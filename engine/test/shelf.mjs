// node engine/test/shelf.mjs <site> <state folder> <a small PDF with contents> [folder for pictures]
// Everybody's own textbooks (engine/reader), in a browser: a guest's PDF never leaves the browser, the owner's is on every device
// where the feature sync is on (site.json), and stays in the browser like a guest's where it is off.
// Against this repository's own dist, served like in guide/engine.md. Playwright comes from the computer, not from package.json.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createHash, randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { ROOT } from "../config.mjs";
import { on } from "../features.mjs";

const { chromium } = createRequire(process.env.PLAYWRIGHT || "/opt/")("playwright");
const [base, state, pdf, pics] = process.argv.slice(2), size = fs.statSync(pdf).size, ACCOUNT = on(JSON.parse(fs.readFileSync(path.join(ROOT, "site.json"), "utf8")), "sync");
await fetch(base + "/", { headers: { Cookie: `sid=${"0".repeat(64)}` } }); // makes the tables
const db = new DatabaseSync(fs.readdirSync(state, { recursive: true }).map((f) => path.join(state, f)).filter((f) => /D1Database.*\.sqlite$/.test(f) && !/metadata/.test(f))[0]);
const signIn = (email) => { const t = randomBytes(32).toString("hex"); db.prepare("INSERT INTO sessions VALUES (?, ?, ?)").run(createHash("sha256").update(t).digest("hex"), email, Date.now() + 1e9); return t; };
const GUEST = "guest@snu.ac.kr", OWNER = "owner@snu.ac.kr", OTHER = "other@snu.ac.kr";
for (const g of [GUEST, OTHER]) db.prepare("INSERT OR IGNORE INTO members VALUES (?, ?)").run(g, Date.now());
const clean = () => db.exec(`DELETE FROM books; DELETE FROM pieces; DELETE FROM spots; DELETE FROM members WHERE email IN ('${GUEST}', '${OTHER}')`);
db.exec("DELETE FROM books; DELETE FROM pieces; DELETE FROM spots");
const count = (t) => db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n, spots = (e) => db.prepare("SELECT k, v FROM spots WHERE email = ?").all(e);
const b = await chromium.launch(), PC = { viewport: { width: 1280, height: 800 } }, PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
async function device(email, o = PC) {
  const c = await b.newContext(o); await c.addCookies([{ name: "sid", value: signIn(email), url: base }]);
  c.sent = []; c.on("request", (r) => r.method() !== "GET" && c.sent.push([r.method(), new URL(r.url()).pathname, r.postDataBuffer()?.length || 0]));
  const p = await c.newPage(); p.errs = []; p.on("pageerror", (e) => p.errs.push(e.message)); p.on("console", (m) => m.type() === "error" && p.errs.push(m.text()));
  return p;
}
const shot = (p, n) => pics && p.screenshot({ path: path.join(pics, n + ".png") }), ready = (p) => p.waitForSelector("body[data-ready]", { timeout: 20000 });
const until = async (f, what) => { for (let t = Date.now(); Date.now() - t < 15000; await new Promise((r) => setTimeout(r, 100))) if (await f()) return; assert.fail(what); };
const flat = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const copy = (name) => ({ name, mimeType: "application/pdf", buffer: fs.readFileSync(pdf) });
const COURSE = await (async () => { const p = await device(GUEST); await p.goto(base + "/"); const c = await p.locator("[data-books]").first().getAttribute("data-books"); await p.context().close(); return c; })();
const ul = (p) => p.locator(`[data-books="${COURSE}"]`), put = (p, files) => ul(p).locator("input[type=file]").setInputFiles(files), my = (p) => ul(p).locator(".my a");

// a guest: two books at once on the first page, one wrong file; nothing of a PDF is sent
const g = await device(GUEST);
await g.goto(base + "/"); await ul(g).locator(".add button").waitFor(); await shot(g, "guest-empty");
await put(g, [copy("진동과_파동.pdf"), { name: "no.pdf", mimeType: "application/pdf", buffer: Buffer.from("hello") }, copy("둘째 책.pdf")]);
await until(async () => (await my(g).count()) === 2, "two books");
assert.deepEqual(await my(g).locator(".t").allTextContents(), ["진동과 파동", "둘째 책"]);
await shot(g, "guest-two");
await my(g).first().click(); await ready(g);
await g.locator(".tour").waitFor(); await shot(g, "guest-tour");
let steps = 0; while (await g.locator(".tour .next").count()) { steps++; await g.locator(".tour .next").click(); }
assert(steps >= 4, `tour: ${steps} steps`);
await until(async () => (await g.locator("#toc a[data-k]").count()) > 10, "contents from the PDF");
await g.locator("#btoc").click(); await g.locator("#toc a", { hasText: "맥놀이" }).click(); await g.waitForTimeout(700);
assert.match(await g.locator("#where").textContent(), /2\.3.*맥놀이/); await shot(g, "guest-read");
const printed = await g.inputValue("#pgi"), real = await g.evaluate(() => READER.S.p); assert(real > +printed, `the book's own page numbers: ${printed}, sheet ${real}`);
// the right number by hand
await g.locator("#btoc").click(); await g.locator("#toc .file button", { hasText: "쪽 번호 맞추기" }).click(); await g.fill("#toc .one input", "101"); await g.keyboard.press("Enter"); await g.waitForTimeout(200);
assert.equal(await g.inputValue("#pgi"), "101"); await g.keyboard.press("Escape");
await g.fill("#pgi", "99"); await g.press("#pgi", "Enter"); await g.waitForTimeout(500); assert.equal(await g.inputValue("#pgi"), "99");
// find, in the text
await g.locator("#bfind").click(); await g.fill("#fq", "공명"); await g.press("#fq", "Enter"); await until(async () => /\d+곳/.test(await g.locator("#fc").textContent()), "find"); await shot(g, "guest-find"); await g.keyboard.press("Escape");
// a note on a passage
await g.evaluate(() => { const t = [...document.querySelectorAll(".textLayer span")].filter((s) => s.textContent.trim().length > 12), r = document.createRange(); r.setStart(t[3].firstChild, 0); r.setEnd(t[4].firstChild, 9); const s = getSelection(); s.removeAllRanges(); s.addRange(r); });
await g.locator("#selbar").waitFor(); await shot(g, "guest-select"); await g.locator("#selbar [data-a=memo]").click(); await g.keyboard.type("시험에 나온다"); await g.waitForTimeout(2200); await shot(g, "guest-memo");
const book = await g.evaluate(() => READER.S.p + "");
await g.reload(); await ready(g); await g.waitForTimeout(400);
assert.equal(await g.evaluate(() => READER.S.p + ""), book, "the kept place"); assert.equal(await g.locator("#memo textarea").inputValue(), "시험에 나온다"); assert.equal(await g.locator(".tour").count(), 0);
assert(!g.context().sent.some(([, u]) => u !== "/api/places") && g.context().sent.every(([, , n]) => n < 20000), "a guest's PDF is not sent");
assert.equal(count("books") + count("pieces"), 0); assert(!spots(GUEST).some((s) => s.v.length > 5000));
if (ACCOUNT) assert.equal(await g.evaluate(() => fetch("/api/book").then((r) => r.status)), 403);
assert.deepEqual(g.errs.filter((e) => !/403/.test(e)), []);

// the same guest on a phone: the list and the notes are there, the PDF has to be picked again
const m = await device(GUEST, PHONE);
await m.goto(base + "/"); await until(async () => (await my(m).count()) === 2, "the list on the phone"); assert.equal(await flat(m), 0); await shot(m, "guest-phone-home");
assert.equal(await my(m).first().locator(".m").textContent(), "이 기기에 없음");
await my(m).first().click(); await m.locator("#pick h1").waitFor(); await shot(m, "guest-phone-pick"); await m.setInputFiles("#file", pdf); await ready(m); await m.locator(".tour").waitFor(); await shot(m, "guest-phone-tour"); await m.locator(".tour .skip").click();
await until(async () => (await m.evaluate(() => READER.S.p + "")) === book, "the place follows the account"); await m.locator("#tabs [data-t=memo]").click(); assert.equal(await m.locator("#memo textarea").inputValue(), "시험에 나온다"); assert.equal(await flat(m), 0); await shot(m, "guest-phone-memo");

// another account in the same browser sees nothing of it
await g.context().addCookies([{ name: "sid", value: signIn(OTHER), url: base }]);
await g.goto(base + "/"); await ul(g).locator(".add button").waitFor(); await g.waitForTimeout(500); assert.equal(await my(g).count(), 0);
await g.context().addCookies([{ name: "sid", value: signIn(GUEST), url: base }]);
await g.goto(base + "/"); await until(async () => (await my(g).count()) === 2, "back again");

// deleted here, gone there
await my(g).first().click(); await ready(g); await g.locator("#btoc").click(); await g.locator("#toc .file button", { hasText: "지우기" }).click(); await g.waitForTimeout(150); await g.locator("#toc .file button", { hasText: "한 번 더" }).click();
await g.waitForURL(base + "/"); await until(async () => (await my(g).count()) === 1, "one book left"); await g.waitForTimeout(1800);
await m.goto(base + "/"); await until(async () => (await my(m).count()) === 1, "gone on the phone as well");

// a named textbook asks for its PDF; the page for books
const named = g.locator("[data-b]").first(); if (await named.count()) { await named.locator("a").click(); await g.locator("#pick h1").waitFor(); await shot(g, "guest-named"); }
for (const [p, n] of [[g, "guest-books"], [m, "guest-phone-books"]]) { await p.goto(base + "/books/"); await p.waitForTimeout(600); assert.equal(await flat(p), 0); if (pics) await p.screenshot({ path: path.join(pics, n + ".png"), fullPage: true }); }

// an open page asks only for what is new; another account's places are not among it
{ const api = (p, x) => p.evaluate(async ([x]) => (await fetch("/api/places" + (x.since ? "?since=" + x.since : ""), x.spots ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ spots: x.spots }) } : {})).json(), [x]);
  const before = await api(g, {}); assert(before.now > 0); const put1 = await api(g, { spots: { "rd-since-test": "1" } }); assert(put1.at >= before.now);
  assert((await api(g, { since: put1.at - 1 })).spots["rd-since-test"].v === "1"); assert(!("rd-since-test" in (await api(g, { since: put1.at })).spots)); await api(g, { spots: { "rd-since-test": null } }); assert(!("rd-since-test" in (await api(g, {})).spots)); }

// the owner without the storage: the same as a guest
const o = await device(OWNER);
if (!ACCOUNT) {
  await o.goto(base + "/"); await ul(o).locator(".add button").waitFor(); await put(o, [copy("진동과 파동.pdf")]); await until(async () => (await my(o).count()) === 1, "the owner's book"); await o.waitForTimeout(1800); await shot(o, "owner-home");
  const q = await device(OWNER, PHONE); await q.goto(base + "/"); await until(async () => (await my(q).locator(".m").textContent()) === "이 기기에 없음", "the owner's phone");
  assert(!o.context().sent.some(([, u]) => u !== "/api/places")); assert.equal(count("books") + count("pieces"), 0);
  for (const p of [m, o, q]) assert.deepEqual(p.errs, []);
  await b.close(); clean(); console.log("ok, without storage in the account"); process.exit(0);
}

// the owner: kept in the account, open on the phone at once
await o.goto(base + "/"); await ul(o).locator(".add button").waitFor(); await put(o, [copy("진동과 파동.pdf")]);
await until(() => count("books") === 1, "the owner's PDF is in the account"); assert.equal(count("pieces"), Math.ceil(size / 524288)); await until(async () => (await my(o).locator("span.m").textContent()).endsWith("MB"), "done");
await o.waitForTimeout(1800); await shot(o, "owner-home");
const q = await device(OWNER, PHONE); await q.goto(base + "/"); await until(async () => (await my(q).count()) === 1, "the owner's phone"); await my(q).first().click(); await ready(q); assert.equal(await q.locator("#pick").isHidden(), true);
await q.locator(".tour .skip").click(); await q.locator("#btoc").click(); await shot(q, "owner-phone-toc");
const r = await q.evaluate(() => fetch("/api/book").then((x) => x.json())); assert.equal(r.used, size); assert.equal(r.files.length, 1);
await q.locator("#toc .file button", { hasText: "이름 바꾸기" }).click(); await q.fill("#toc .one input", "진동"); await q.keyboard.press("Enter"); await q.waitForTimeout(1900);
await o.goto(base + "/books/"); await until(async () => (await my(o).locator(".t").textContent()) === "진동", "the new name"); if (pics) await o.screenshot({ path: path.join(pics, "owner-books.png"), fullPage: true });
// no room left in the account: the file stays on the device and says so
db.prepare("UPDATE books SET size = ?").run(310 * 2 ** 20); await o.goto(base + "/"); await put(o, [copy("셋째.pdf")]); await until(async () => (await my(o).last().locator(".m").textContent()) === "이 기기에만", "full"); assert.equal(count("books"), 1); await shot(o, "owner-full");
await q.locator("#toc .file button", { hasText: "지우기" }).click(); await q.waitForTimeout(150); await q.locator("#toc .file button", { hasText: "한 번 더" }).click(); await q.waitForURL(base + "/"); await until(() => count("books") + count("pieces") === 0, "deleted in the account");
for (const p of [m, o, q]) assert.deepEqual(p.errs, []);
await b.close(); clean();
console.log("ok");
