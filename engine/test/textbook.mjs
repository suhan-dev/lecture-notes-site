// node engine/test/textbook.mjs [folder for pictures]
// A textbook from the PDF to "답 보기" (guide/textbook.md): finds the problems of made-up books, writes answers, checks, builds, and opens
// the viewer in a browser when Playwright is on the computer. Everything happens in a folder of its own.
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { ENGINE } from "../config.mjs";
import { scanBook } from "../scan-book.mjs";
import { sampleBook } from "./sample-book.mjs";

const pics = process.argv[2], root = fs.mkdtempSync(path.join(os.tmpdir(), "book-")), env = { ...process.env, NOTES_ROOT: root }, file = path.join(root, "carts.pdf");
const run = (f, ...a) => execFileSync(process.execPath, [path.join(ENGINE, f), ...a], { env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const fails = (f, ...a) => { try { run(f, ...a); } catch (e) { return e.stdout; } assert.fail(`${f} ${a.join(" ")} should have failed`); };

// 1. chapters, problems and heights of eight kinds of book
for (const style of ["one", "two", "word"]) for (const cols of style === "word" ? [false] : [false, true]) for (const outline of [true, false]) {
  const b = sampleBook({ style, cols, outline, each: cols ? 24 : 9 }); fs.writeFileSync(file, b.pdf);
  const { toc, form } = scanBook(file), P = toc.flatMap((c) => c.probs), say = `${style}${cols ? " two columns" : ""}${outline ? "" : " without bookmarks"}`;
  assert.deepEqual(toc.map((c) => c.p), b.chapters, `${say}: chapters`); assert.equal(form.shift, 4, `${say}: printed pages`);
  assert.deepEqual(P.map((q) => q.n), b.truth.map((q) => q.n), `${say}: problems`);
  for (const [i, q] of P.entries()) { const t = b.truth[i]; assert(q.p === t.p && Math.abs(q.y - t.y) < .012, `${say}: ${q.n} at ${q.p}/${q.y}, is at ${t.p}/${t.y.toFixed(4)}`); assert.equal(!!q.box, cols, `${say}: ${q.n} box`); }
  assert(toc.every((c) => c.secs.length === 3), `${say}: sections`);
  console.log(`ok  ${say}: ${P.length} problems`);
}

// 2. from the PDF to the page, with the commands of guide/textbook.md
fs.writeFileSync(path.join(root, "site.json"), JSON.stringify({ name: "강의노트", origin: "https://example.pages.dev", access: "invite", domain: "example.ac.kr", languages: ["ko", "en"], terms: [] }));
fs.writeFileSync(file, sampleBook({ style: "one" }).pdf);
run("book.mjs", "new", "carts", "작은 수레 책", file); run("book.mjs", "scan", "carts");
assert.match(run("book.mjs", "look", "carts", "2"), /pages-\d+/); assert.match(run("book.mjs", "text", "carts", "2.1"), /2\.1 {2}page/); run("book.mjs", "start", "carts", "1");
assert.match(fails("check.mjs"), /title/); // an empty form is not an answer yet
const answer = (ko) => `---\ntitle: ${ko ? "직선 운동" : "Straight lines"}\n---\n\n::: problem ${ko ? "용수철의 진동수 $f$" : "The frequency $f$ of a spring"} {#prob:1.1}\n${ko ? "용수철 상수 $k$와 질량 $m$이 주어질 때, 진동수를 구하고 질량을 두 배로 하면 어떻게 되는지 답한다." : "Given the stiffness $k$ and the mass $m$: the frequency, and how it changes for twice the mass."}\n:::\n\n::: solution a\n${ko ? "운동 방정식은" : "The equation of motion is"}\n\n$$m\\ddot x=-kx \\label{eq:motion}$$\n\n**${ko ? "답" : "Answer"}.** $f=\\frac{1}{2\\pi}\\sqrt{k/m}=3.2\\unit{Hz}$.\n:::\n\n::: solution b\n${ko ? "\\eqref{eq:motion}에서" : "From \\eqref{eq:motion},"} $f\\propto m^{-1/2}$${ko ? "이다." : "."}\n\n**${ko ? "답" : "Answer"}.** ${ko ? "진동수가 $1/\\sqrt2$배가 된다." : "The frequency falls by $1/\\sqrt2$."}\n:::\n\n::: remark\n${ko ? "진폭은 진동수에 들어가지 않는다." : "The amplitude does not enter."}\n:::\n\n::: problem ${ko ? "두 수레의 충돌" : "Two carts meet"} {#prob:1.2}\n${ko ? "같은 질량의 두 수레가 붙을 때 나중 속력을 구한다." : "Equal masses stick together: the final speed."}\n:::\n\n::: solution\n${ko ? "운동량이 보존된다." : "Momentum is conserved."}\n\n**${ko ? "답" : "Answer"}.** $v/2$.\n:::\n`;
const at = (l) => path.join(root, `books/carts/answers/01.${l}.md`); for (const l of ["ko", "en"]) fs.writeFileSync(at(l), answer(l === "ko"));
run("check.mjs"); assert.match(run("book.mjs", "check", "carts"), /^ok/);
fs.writeFileSync(at("en"), answer(false).replace("Equal masses stick together: the final speed.", "Two carts of equal mass meet and stick together. Find the speed afterwards."));
assert.match(run("book.mjs", "check", "carts"), /is the book's wording/); fs.writeFileSync(at("en"), answer(false));
fs.writeFileSync(at("ko"), answer(true).replace("{#prob:1.2}", "{#prob:1.99}")); assert.match(fails("check.mjs"), /1\.99 is not in chapter 1/); fs.writeFileSync(at("ko"), answer(true));
run("build.mjs");
const dist = path.join(root, "dist/me/books/carts"), part = fs.readFileSync(path.join(dist, "ans/ko/1.1.html"), "utf8");
assert.deepEqual([...part.matchAll(/data-part="(\w+)"/g)].map((m) => m[1]), ["q", "a", "b", "note"]); assert(!/<a /.test(part));
assert(!fs.readdirSync(path.join(root, "dist"), { recursive: true }).some((f) => /\.pdf$/i.test(f)), "no PDF of a textbook on the site");
assert(!fs.readFileSync(path.join(dist, "book.js"), "utf8").includes("passes two marks"), "no text of the book on the site");
// what is switched off is not on the pages
const home = () => fs.readFileSync(path.join(root, "dist/me/index.html"), "utf8"); assert.match(home(), /href="\/books\/"/); assert.match(home(), /href="\/me\/hw\/"/);
run("features.mjs", "textbooks=off", "homework=off"); run("build.mjs"); assert(!/href="\/books\/"|href="\/me\/hw\/"/.test(home())); run("features.mjs", "textbooks=on", "homework=on"); run("build.mjs");
console.log("ok  commands, answers, pages");

// 3. the viewer
let chromium; try { ({ chromium } = createRequire(process.env.PLAYWRIGHT || "/opt/")("playwright")); } catch { console.log("no Playwright here: the viewer was not opened"); }
if (chromium) {
  const TYPE = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".wasm": "application/wasm", ".woff2": "font/woff2" }, D = path.join(root, "dist");
  const srv = http.createServer((q, r) => { let f = path.join(D, decodeURIComponent(q.url.split("?")[0])); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); const ok = f.startsWith(D) && fs.existsSync(f); r.writeHead(ok ? 200 : 404, { "content-type": TYPE[path.extname(f)] || "application/octet-stream" }).end(ok ? fs.readFileSync(f) : ""); }).listen(0);
  const base = `http://localhost:${srv.address().port}`, b = await chromium.launch(), shot = (p, n) => pics && p.screenshot({ path: path.join(pics, `${n}.png`) });
  for (const [name, o] of [["computer", { viewport: { width: 1280, height: 800 } }], ["phone", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]) {
    const c = await b.newContext({ ...o, permissions: ["clipboard-read", "clipboard-write"] }), p = await c.newPage(), errs = []; p.on("pageerror", (e) => errs.push(e.message));
    await p.goto(`${base}/me/books/carts/`); await p.locator("#pick input[type=file]").setInputFiles(file); await p.waitForSelector("body[data-ready]");
    await p.evaluate(() => READER.jump("q1.1")); const qa = p.locator(".qa").first(); await qa.waitFor(); await p.waitForTimeout(600); await shot(p, `${name}-book`);
    assert.equal(await p.locator(".qa").count(), 2, "a button at each problem that has an answer"); await qa.click();
    const ans = p.locator(name === "computer" ? "#peek .ans" : "#prob .an .ans"); await ans.first().locator(".katex").first().waitFor(); await p.waitForTimeout(500); await shot(p, `${name}-answer`);
    assert.match((await ans.allTextContents()).join(" "), /운동 방정식은/); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    if (name === "computer") { // a copied answer comes with its formulas as LaTeX
      await p.evaluate(() => { const a = document.querySelector("#peek .ans"), r = document.createRange(); r.selectNodeContents(a); const s = getSelection(); s.removeAllRanges(); s.addRange(r); document.execCommand("copy"); });
      assert.match(await p.evaluate(() => navigator.clipboard.readText()), /\$\$m\\ddot x=-kx \\tag\{1\.1\}\$\$/);
      await p.evaluate(() => getSelection().removeAllRanges());
    }
    assert.deepEqual(errs, []); await c.close(); console.log(`ok  viewer on a ${name}`);
  }
  await b.close(); srv.close();
}
fs.rmSync(root, { recursive: true, force: true });
console.log("ok");
