// node engine/test/book.mjs <site> <state folder>    The owner's PDF for a book viewer (functions/api/book.js), against this repository's
// own dist, served like in guide/engine.md.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createHash, randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";

const [base, state] = process.argv.slice(2), CH = 512 * 1024;
const call = async (p, token, method = "GET", body, origin = base) => {
  const r = await fetch(base + "/api/book" + p, { method, redirect: "manual", headers: { ...(origin && { Origin: origin }), ...(token ? { Cookie: `sid=${token}` } : {}) }, body: body && (typeof body === "string" ? body : JSON.stringify(body)) });
  const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch { /* a piece */ }
  return { status: r.status, text, json, cache: r.headers.get("cache-control") };
};
await fetch(base + "/", { headers: { Cookie: `sid=${"0".repeat(64)}` } }); // makes the tables
const file = fs.readdirSync(state, { recursive: true }).map((f) => path.join(state, f)).filter((f) => /D1Database.*\.sqlite$/.test(f) && !/metadata/.test(f))[0];
const db = new DatabaseSync(file), signIn = (email) => { const t = randomBytes(32).toString("hex"); db.prepare("INSERT INTO sessions VALUES (?, ?, ?)").run(createHash("sha256").update(t).digest("hex"), email, Date.now() + 1e9); return t; };
const owner = signIn("owner@snu.ac.kr"), guest = signIn("guest@snu.ac.kr"), stranger = signIn("stranger@snu.ac.kr");
db.prepare("INSERT OR IGNORE INTO members VALUES (?, ?)").run("guest@snu.ac.kr", Date.now());
const count = (t) => db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n, name = () => randomBytes(16).toString("hex");
const data = randomBytes(CH * 2 + 777), part = (d, i) => d.subarray(i * CH, (i + 1) * CH).toString("base64"), A = name(), B = name();
const about = (up, d, more) => ({ up, name: "book.pdf", size: d.length, n: Math.ceil(d.length / CH), ch: CH, pages: 571, ...more });
await call("?id=bk", owner, "DELETE");

// before and after there is something to see, nobody else gets in, writes or learns of it
const shut = async () => {
  const was = JSON.stringify([count("books"), count("pieces")]);
  for (const [t, status] of [["", 401], ["x".repeat(64), 401], [stranger, 401], [guest, 403]])
    for (const [p, m, b] of [["?id=bk"], [`?id=bk&up=${A}&i=0`], [`?id=bk&up=${A}&i=0`, "PUT", part(data, 0)], ["?id=bk", "POST", about(A, data)], ["?id=bk", "DELETE"]]) { const r = await call(p, t, m, b); assert.equal(r.status, status, `${p} ${m}`); assert(!r.text.includes(A) && r.text.length < 60); }
  for (const o of ["https://evil.example", ""]) for (const [p, m, b] of [[`?id=bk&up=${A}&i=0`, "PUT", "AAAA"], ["?id=bk", "POST", about(A, data)], ["?id=bk", "DELETE"]]) assert.equal((await call(p, owner, m, b, o)).status, 403);
  assert.equal(JSON.stringify([count("books"), count("pieces")]), was);
};
await shut();

// bad addresses and pieces
for (const p of ["?id=", "?id=../x", "?id=BK", `?id=bk&up=${A}&i=-1`, `?id=bk&up=${A}&i=400`, `?id=bk&up=${A}&i=1.5`, "?id=bk&up=x&i=0"]) assert.equal((await call(p, owner)).status, 400, p);
for (const [b, s] of [["", 400], ["abc", 400], ["<b>x</b>", 400], ["A".repeat(699052 + 4), 413]]) assert.equal((await call(`?id=bk&up=${A}&i=0`, owner, "PUT", b)).status, s);

// a copy shows only when it is complete
assert.equal((await call("?id=bk", owner)).json.file, null);
for (const i of [0, 1]) assert.equal((await call(`?id=bk&up=${A}&i=${i}`, owner, "PUT", part(data, i))).status, 200);
assert.equal((await call("?id=bk", owner, "POST", about(A, data))).status, 409);
assert.equal((await call("?id=bk", owner)).json.file, null);
await call(`?id=bk&up=${A}&i=2`, owner, "PUT", part(data, 2));
for (const bad of [{ size: 5 }, { ch: 9 }, { pages: 0 }, { n: 2 }, { up: "x" }, { name: 5 }]) assert.equal((await call("?id=bk", owner, "POST", about(A, data, bad))).status, 400);
assert.equal((await call("?id=bk", owner, "POST", about(A, data))).status, 200);
let r = await call("?id=bk", owner);
assert.equal(r.cache, "no-store"); assert.equal(r.json.file.up, A); assert.equal(r.json.file.size, data.length);
const back = async (up, d) => { const got = []; for (let i = 0; i < Math.ceil(d.length / CH); i++) { const x = await call(`?id=bk&up=${up}&i=${i}`, owner); assert.equal(x.status, 200); got.push(Buffer.from(x.text, "base64")); } assert(Buffer.concat(got).equals(d)); };
await back(A, data);
assert.equal((await call(`?id=bk&up=${A}&i=3`, owner)).status, 404); assert.equal((await call(`?id=other&up=${A}&i=0`, owner)).status, 404);
await shut();

// another file takes its place, and what broke off in between is cleared
const other = randomBytes(CH + 5), C = name();
await call(`?id=bk&up=${C}&i=0`, owner, "PUT", part(other, 0)); // breaks off here
await call(`?id=bk&up=${B}&i=0`, owner, "PUT", part(other, 0)); assert.equal(count("pieces"), 4); await back(A, data);
await call(`?id=bk&up=${B}&i=1`, owner, "PUT", part(other, 1)); await call("?id=bk", owner, "POST", about(B, other));
assert.equal(count("pieces"), 2); await back(B, other); assert.equal((await call(`?id=bk&up=${A}&i=0`, owner)).status, 404);
assert.equal((await call("?id=bk", owner, "DELETE")).status, 200); assert.equal((await call("?id=bk", owner)).json.file, null); assert.equal(count("pieces"), 0);

// the list, and no room left: what came of the copy is cleared, the copy that stood there stays
await call(`?id=bk&up=${A}&i=0`, owner, "PUT", part(data, 0)); await call(`?id=bk&up=${A}&i=1`, owner, "PUT", part(data, 1)); await call(`?id=bk&up=${A}&i=2`, owner, "PUT", part(data, 2)); await call("?id=bk", owner, "POST", about(A, data));
r = await call("", owner); assert.deepEqual(r.json.files.map((f) => [f.id, f.size]), [["bk", data.length]]); assert.equal(r.json.used, data.length); assert(r.json.most > 2e8);
for (const [t, s] of [["", 401], [guest, 403]]) assert.equal((await call("", t)).status, s);
const fill = db.prepare("INSERT INTO pieces VALUES ('fill', ?, 'owner@snu.ac.kr', 'fill', 'AAAA')"); for (let i = 0; i < 596; i++) fill.run(i);
assert.equal((await call(`?id=bk&up=${B}&i=0`, owner, "PUT", part(other, 0))).status, 200); assert.equal((await call(`?id=bk&up=${B}&i=1`, owner, "PUT", part(other, 1))).status, 507);
assert.equal(count("pieces"), 599); await back(A, data); db.exec("DELETE FROM pieces; DELETE FROM books");
console.log("ok, book");
