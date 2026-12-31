// node engine/test/ask.mjs <site> <state folder> <models.mjs address>    Keys, limits and conversations of the question window,
// against a local server with ANTHROPIC_API_KEY=sk-ant-owner-key-000000000000000000 and both *_BASE_URL set to models.mjs.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createHash, randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";

const [base, state, models] = process.argv.slice(2), OWNERS = "sk-ant-owner-key-000000000000000000", HERS = "sk-ant-guest-key-1111111111111111abcd";
const call = async (p, token, method = "GET", body) => {
  const r = await fetch(base + p, { method, redirect: "manual", headers: { Origin: base, "Content-Type": "application/json", ...(token ? { Cookie: `sid=${token}` } : {}) }, body: body && JSON.stringify(body) });
  const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch { /* a stream */ }
  return { status: r.status, text, json, chat: r.headers.get("x-chat"), model: r.headers.get("x-model") };
};
const asked = async () => (await fetch(models + "/asked")).json();
const LESSON = "/2027-1/mechanics/1/", ask = (token, more = {}) => call("/api/ask", token, "POST", { source: LESSON + "text.json", page: LESSON, section: "s1.2", question: "왜 그런가요?", ...more });

await call("/", "x");
const file = fs.readdirSync(state, { recursive: true }).map((f) => path.join(state, f)).filter((f) => /D1Database.*\.sqlite$/.test(f) && !/metadata/.test(f))[0];
const db = new DatabaseSync(file), signIn = (email) => { const t = randomBytes(32).toString("hex"); db.prepare("INSERT INTO sessions VALUES (?, ?, ?)").run(createHash("sha256").update(t).digest("hex"), email, Date.now() + 1e9); return t; };
const owner = signIn("owner@snu.ac.kr"), guest = signIn("guest@snu.ac.kr"), other = signIn("other@snu.ac.kr");
await call("/api/members", owner, "POST", { emails: "guest other" });
await asked();

// nobody without a session
for (const [p, m] of [["/api/ai"], ["/api/ai", "PUT"], ["/api/chats"], ["/api/chats", "DELETE"], ["/api/ask", "POST"]]) assert.equal((await call(p, "", m)).status, 401, p);
assert.equal((await asked()).length, 0);

// the owner asks with the site's key; the reply never holds it
let r = await ask(owner, { selection: "감쇠" });
assert.equal(r.status, 200); assert.match(r.text, /text_delta/); assert(!r.text.includes(OWNERS));
let [q] = await asked();
assert.equal(q.key, OWNERS); assert.equal(q.body.model, "claude-opus-5-6");
assert.match(q.body.messages[0].content, /<notes>[\s\S]*<selection>\n감쇠/);
assert(!q.body.messages[0].content.includes("## 요약") && q.body.system.includes("1.2 세 가지 운동"), "only the section, and the contents");
const mine = r.chat;
assert.equal((await call("/api/chats", owner, "POST", { id: mine, answer: "답 하나", use: "입력 9" })).status, 200);
r = await ask(owner, { chat: mine, question: "그다음은?" });
[q] = await asked();
assert.equal(q.body.messages.length, 3); assert(!q.body.messages[2].content.includes("<notes>"), "a section is sent once");

// a guest without a key gets nothing, whatever they ask for, and the model company is not called
for (const more of [{}, { model: "claude-haiku-5-5" }, { key: "x" }, { chat: mine }]) { r = await ask(guest, more); assert.equal(r.status, 402); assert.equal(r.json.error, "key"); }
assert.equal((await asked()).length, 0, "a guest used the owner's key");
r = await call("/api/ai", guest); assert.equal(r.json.model, null); assert(!r.json.site.anthropic && !r.text.includes("sk-ant"));
// nor may a guest give themselves a share
assert.equal((await call("/api/members", guest, "PATCH", { email: "guest@snu.ac.kr", daily: 9 })).status, 403);

// the owner's page is not a source for a guest
assert.equal((await ask(owner, { source: "/me/2027-1/secret/1/text.json" })).status, 200);
for (const s of ["/me/2027-1/secret/1/text.json", "/ME/2027-1/secret/1/text.json", "/%6de/2027-1/secret/1/text.json", "/x/../me/2027-1/secret/1/text.json", "//me/2027-1/secret/1/text.json", "https://evil.example/a.json"]) assert.equal((await ask(guest, { source: s })).status, 404, s);
await asked();

// a guest's own key: sealed in the database, never shown again, used only for that guest
assert.equal((await call("/api/ai", guest, "PUT", { provider: "anthropic", key: "hello" })).status, 400);
r = await call("/api/ai", guest, "PUT", { provider: "anthropic", key: HERS });
assert.equal(r.status, 200); assert(!r.text.includes(HERS)); assert.equal(r.json.own.anthropic, "abcd");
const row = db.prepare("SELECT * FROM keys").get(); assert(!JSON.stringify(row).includes(HERS.slice(0, 20)));
r = await ask(guest); const theirs = r.chat; assert.equal(r.status, 200); [q] = await asked(); assert.equal(q.key, HERS);
r = await ask(other); assert.equal(r.status, 402);
db.prepare("INSERT INTO keys VALUES ('other@snu.ac.kr', 'anthropic', ?, 'abcd')").run(row.sealed); // the row copied by hand to another account
assert.equal((await ask(other)).status, 402); assert.equal((await asked()).length, 0);

// conversations: each account sees, extends and deletes its own
assert.equal((await call("/api/chats", owner)).json.chats.length, 2);
assert.deepEqual((await call("/api/chats", guest)).json.chats.map((c) => c.id), [theirs]);
for (const [who, id] of [[guest, mine], [owner, theirs], [other, theirs]]) {
  assert.equal((await call("/api/chats?id=" + id, who)).status, 404);
  assert.equal((await call("/api/chats", who, "POST", { id, answer: "x" })).status, 404);
  await call("/api/chats", who, "DELETE", { id });
}
assert.equal((await call("/api/chats?id=" + theirs, guest)).json.messages.length, 1);
r = await call("/api/chats?id=" + mine, owner); assert.equal(r.json.messages.length, 3); assert.equal(r.json.messages[1].use, "입력 9");
r = await ask(guest, { chat: mine }); assert.notEqual(r.chat, mine); [q] = await asked(); assert.equal(q.body.messages.length, 1, "someone else's conversation was sent");

// a share of the owner's key: counted, also for many at once, and a failed question is given back
await call("/api/ai", other, "DELETE", { provider: "anthropic" });
r = await call("/api/members", owner, "PATCH", { email: "other@snu.ac.kr", daily: 3 }); assert.equal(r.json.members.find((m) => m.email.startsWith("other")).daily, 3);
const many = await Promise.all(Array.from({ length: 8 }, () => ask(other)));
assert.equal(many.filter((x) => x.status === 200).length, 3); assert(many.filter((x) => x.status !== 200).every((x) => x.json.error === "limit"));
assert.equal((await asked()).length, 3); assert.equal((await call("/api/ai", other)).json.left, 0);
await call("/api/members", owner, "PATCH", { email: "stranger@snu.ac.kr", daily: 3 }); assert(!db.prepare("SELECT 1 FROM shares WHERE email LIKE 'stranger%'").get());

// a key the company refuses, and OpenAI
await call("/api/ai", guest, "PUT", { provider: "anthropic", key: "sk-ant-bad-key-0000000000000000" });
r = await ask(guest); assert.equal(r.status, 502); assert.equal(r.json.error, "refused-key");
await call("/api/ai", guest, "PUT", { provider: "openai", key: "sk-proj-guest-000000000000000000" });
await call("/api/ai", guest, "PUT", { model: "gpt-6.2-sol" });
await asked(); r = await ask(guest); assert.equal(r.model, "GPT-6.2 Sol"); assert.match(r.text, /output_text\.delta/); [q] = await asked(); assert.equal(q.url, "/v1/responses"); assert.equal(q.key, "sk-proj-guest-000000000000000000");

// delete all; a removed guest leaves nothing behind
await call("/api/chats", owner, "DELETE", { all: true }); assert.equal((await call("/api/chats", owner)).json.chats.length, 0); assert((await call("/api/chats", guest)).json.chats.length > 0);
await call("/api/members", owner, "DELETE", { email: "guest@snu.ac.kr" }); await call("/api/members", owner, "DELETE", { email: "other@snu.ac.kr" });
for (const t of ["members", "shares", "sessions", "keys", "prefs", "used", "chats", "messages"]) assert(!db.prepare(`SELECT 1 FROM ${t} WHERE email LIKE 'guest%' OR email LIKE 'other%'`).get(), `${t} still holds a removed guest`);
assert.equal((await call("/api/chats", guest)).status, 401);
console.log("ok, ask");
