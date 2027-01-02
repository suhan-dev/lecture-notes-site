// node engine/test/door.mjs <site> <state folder>    The door, against a local server (guide/engine.md says how to start it).
// Signs three made-up accounts in through the local database and tries every way around the rules.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createHash, randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";

const [base, state] = process.argv.slice(2), HTML = { "Sec-Fetch-Dest": "document" };
const cookie = () => randomBytes(32).toString("hex"), sha = (t) => createHash("sha256").update(t).digest("hex");
const get = async (p, token, more = {}) => {
  const r = await fetch(base + p, { redirect: "manual", ...more, headers: { ...HTML, ...(token ? { Cookie: `sid=${token}` } : {}), ...more.headers } });
  return { status: r.status, headers: r.headers, text: await r.text() };
};
const api = (p, token, method = "GET", body, origin = base) => get(p, token, { method, headers: { ...(origin ? { Origin: origin } : {}), "Content-Type": "application/json" }, body: body && JSON.stringify(body) });

await get("/", cookie()); // makes the tables
const file = fs.readdirSync(state, { recursive: true }).map((f) => path.join(state, f)).filter((f) => /D1Database.*\.sqlite$/.test(f) && !/metadata/.test(f))[0];
const db = new DatabaseSync(file), signIn = (email) => { const t = cookie(); db.prepare("INSERT INTO sessions VALUES (?, ?, ?)").run(sha(t), email, Date.now() + 1e9); return t; };
const owner = signIn("owner@snu.ac.kr"), stranger = signIn("stranger@snu.ac.kr");
const old = cookie(); db.prepare("INSERT INTO sessions VALUES (?, ?, ?)").run(sha(old), "owner@snu.ac.kr", Date.now() - 1);

const SECRET = /BOOKSECRET|PNGSECRET|HWSECRET|비밀 과목|잠긴 책/, NOTES = /일반역학|감쇠/, DOOR = /Google로 로그인/;
const own = ["/me/", "/me", "/me/index", "/me/index.html", "/me/books/sk3/", "/me/books/sk3/index.html", "/me/books/sk3/a.png", "/me/2027-1/secret/", "/me/2027-1/secret/1/", "/me/hw/", "/me/books/", "/me/books/read/", "/me/2027-1/mechanics/", "/me/2027-1/mechanics/hw/1/", "/me/2027-1/mechanics/hw/1/text.json", "/me/2027-1/mechanics/hw/1/mine/01-1.pdf"];
const tricks = ["/ME/", "/Me/books/sk3/", "/%6de/", "/%6D%65/books/sk3/", "//me/", "/./me/", "/x/../me/", "/x/%2e%2e/me/books/sk3/", "/%2fme/", "/me%2fbooks%2fsk3%2f", "/x%2f..%2fme/books/sk3/a.png", "/%5cme/", "/%256de/", "/me;x/books/sk3/", "/2027-1/../me/books/sk3/a.png", "/me/books/sk3/a.png?x=/fonts/", "/fonts/../me/books/sk3/a.png", "/fonts/%2e%2e/me/books/sk3/a.png", "/fonts/..%2fme/books/sk3/a.png", "/style.css/../me/", "/me/%00", "/hw/", "/hw", "/%68w/", "/2027-1/mechanics/hw/1/", "/2027-1/mechanics/hw/1/mine/01-1.pdf", "/covers/../me/hw/", "/covers/%2e%2e/me/books/sk3/a.png", "/2027-1/mechanics/../../me/hw/", "/2027-1/mechanics/%2e%2e/%2e%2e/me/2027-1/mechanics/hw/1/", "/%E0%A4%A"];

for (const [who, token] of [["nobody", ""], ["a made-up cookie", cookie()], ["an old session", old], ["a stranger with a session", stranger]]) {
  for (const p of ["/", "/books/", "/books/read/?b=open", "/2027-1/mechanics/", "/2027-1/mechanics/1/", "/settings/", ...own, ...tricks]) {
    for (const h of [HTML, { "Sec-Fetch-Dest": "image" }, { "Sec-Fetch-Dest": "" }]) {
      const r = await get(p, token, { headers: h });
      assert(!SECRET.test(r.text) && !NOTES.test(r.text), `${who} reads ${p}`);
    }
  }
  assert(DOOR.test((await get("/", token)).text), `${who}: no sign-in page`);
  for (const p of ["/api/me", "/api/members"]) assert.equal((await api(p, token)).status, 401, `${who} ${p}`);
  assert.equal((await api("/api/members", token, "POST", { emails: "x" })).status, 401);
}
assert.match((await get("/build.json")).text, /commit/);
// link previews and icons are for everybody: a phone fetches them without the session, a messenger before anybody signs in
for (const p of ["/favicon.ico", "/favicon.svg", "/favicon-32.png", "/apple-touch-icon.png", "/icon-192.png", "/icon-512.png", "/icon-maskable-512.png", "/og.jpg", "/covers/door.webp", "/covers/blue.webp", "/reader/reader.js", "/site.webmanifest", "/robots.txt"]) assert.equal((await get(p, "", { headers: { "Sec-Fetch-Dest": "image" } })).status, 200, p);
assert.match((await get("/2027-1/mechanics/", "", { headers: { "Sec-Fetch-Dest": "" } })).text, /property="og:image"/);

// the owner invites
let r = await get("/", owner);
assert(NOTES.test(r.text) && SECRET.test(r.text), "the owner's first page");
assert.equal(r.headers.get("cache-control"), "private, no-cache");
for (const p of own.filter((p) => p.endsWith("/") || /png$|pdf$/.test(p))) assert.equal((await get(p, owner)).status, 200, `owner ${p}`);
assert.match((await get("/2027-1/mechanics/", owner)).text, /HWSECRET/); // the course page with its homework
for (const p of ["/books/", "/books/read/"]) assert.match((await get(p, owner)).text, /비밀 과목의 교재/, p);
assert.equal((await get("/hw/", owner)).headers.get("location"), "/me/hw/");
assert.equal((await api("/api/members", owner, "POST", { emails: "a@gmail.com" })).status, 400);
assert.equal((await api("/api/members", owner, "POST", { emails: "guest" }, "https://evil.example")).status, 403);
assert.equal((await api("/api/members", owner, "POST", { emails: "guest" }, "")).status, 403);
r = await api("/api/members", owner, "POST", { emails: "Guest, second@snu.ac.kr" });
assert.deepEqual(JSON.parse(r.text).members.map((m) => m.email).sort(), ["guest@snu.ac.kr", "second@snu.ac.kr"]);

// a guest reads the notes and nothing of the owner's
const guest = signIn("guest@snu.ac.kr");
r = await get("/", guest);
assert(NOTES.test(r.text) && !SECRET.test(r.text), "the guest's first page");
assert.equal((await get("/2027-1/mechanics/1/", guest)).status, 200);
r = await get("/2027-1/mechanics/", guest); assert(r.status === 200 && !/HWSECRET|\/hw\/|과제/.test(r.text), "homework on the guest's course page");
for (const p of [...own, ...tricks]) { r = await get(p, guest); assert(!SECRET.test(r.text), `guest reads ${p}`); assert.notEqual(r.status === 200 && p.startsWith("/me"), true, `guest ${p} ${r.status}`); }
for (const p of ["/books/", "/books/read/?b=open", "/past/"]) { r = await get(p, guest); assert(r.status === 200 && !SECRET.test(r.text), `guest ${p}`); }
assert.match((await get("/books/", guest)).text, /공개 교재/);
assert.equal((await api("/api/members", guest)).status, 403);
assert.equal((await api("/api/members", guest, "POST", { emails: "friend" })).status, 403);
assert.equal((await api("/api/members", guest, "DELETE", { email: "second@snu.ac.kr" })).status, 403);
assert.deepEqual(JSON.parse((await api("/api/me", guest)).text), { email: "guest@snu.ac.kr", owner: false, tag: sha("guest@snu.ac.kr").slice(0, 8) });

// and is taken off the list
await api("/api/members", owner, "DELETE", { email: "guest@snu.ac.kr" });
assert(DOOR.test((await get("/", guest)).text), "a removed guest still reads");
await api("/api/members", owner, "DELETE", { email: "second@snu.ac.kr" });
// signing out ends the session itself
await get("/__logout", owner);
assert(DOOR.test((await get("/", owner)).text), "the session lives after signing out");
// a post to the sign-in address without Google's token
r = await get("/__auth/google", "", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: "nonce=" + "a".repeat(32) + "%7C%2F" }, body: "state=" + "a".repeat(32) + "&id_token=x.y.z" });
assert(r.status === 403 && !(r.headers.get("set-cookie") || "").includes("sid="));
console.log("ok, door");
