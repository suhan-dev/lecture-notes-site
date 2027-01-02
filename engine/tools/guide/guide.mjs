// The three pictures of /books/ (engine/theme/books.html), taken from a made-up book on a made-up site:
//   python3 engine/tools/guide/sample.py && xelatex ex.tex && xelatex ex.tex
//   node engine/test/content.mjs <folder>, serve it like in guide/engine.md, then
//   node engine/tools/guide/guide.mjs <site> <state folder> ex.pdf
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { DatabaseSync } from "node:sqlite";

const { chromium } = createRequire(process.env.PLAYWRIGHT || "/opt/")("playwright");
const [base, state, pdf] = process.argv.slice(2), OUT = path.join(import.meta.dirname, "../../reader");
await fetch(base + "/", { headers: { Cookie: `sid=${"0".repeat(64)}` } });
const db = new DatabaseSync(fs.readdirSync(state, { recursive: true }).map((f) => path.join(state, f)).filter((f) => /D1Database.*\.sqlite$/.test(f) && !/metadata/.test(f))[0]);
const t = randomBytes(32).toString("hex"); db.exec("DELETE FROM spots"); db.prepare("INSERT OR IGNORE INTO members VALUES (?, ?)").run("guest@snu.ac.kr", Date.now());
db.prepare("INSERT INTO sessions VALUES (?, ?, ?)").run(createHash("sha256").update(t).digest("hex"), "guest@snu.ac.kr", Date.now() + 1e9);
const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 1040, height: 650 }, deviceScaleFactor: 2 }); await c.addCookies([{ name: "sid", value: t, url: base }]);
const p = await c.newPage(), wait = (ms) => p.waitForTimeout(ms);
const keep = async (n, clip) => { const f = path.join(OUT, `guide-${n}`); await p.screenshot({ path: f + ".png", clip }); execFileSync("python3", ["-c", "import sys; from PIL import Image; Image.open(sys.argv[1]).convert('RGB').save(sys.argv[2], quality=84, method=6)", f + ".png", f + ".webp"]); fs.rmSync(f + ".png"); };
await p.addInitScript(() => localStorage.setItem("reader-tour", "1"));
await p.goto(base + "/"); await p.locator("[data-books] input").first().setInputFiles([{ name: "진동과 파동.pdf", mimeType: "application/pdf", buffer: fs.readFileSync(pdf) }, { name: "연습문제집.pdf", mimeType: "application/pdf", buffer: fs.readFileSync(pdf) }]);
await p.locator(".my a").nth(1).waitFor(); await p.evaluate(() => { document.querySelectorAll(".hello, .say").forEach((x) => x.remove()); document.querySelectorAll(".my .m").forEach((m, i) => { m.textContent = ["18 MB", "6.4 MB"][i]; }); });
const r = await p.locator(".crs").first().boundingBox(); await keep(1, { x: r.x - 30, y: r.y - 20, width: 580, height: 300 });
await p.locator(".my a").first().click(); await p.waitForSelector("body[data-ready]"); await p.waitForFunction(() => document.querySelectorAll("#toc a[data-k]").length > 5);
await p.evaluate(() => READER.jump("o3")); await wait(2600); await p.evaluate(() => { document.querySelector("#back").hidden = true; }); await p.locator("#btoc").click(); await wait(400); await keep(2);
await p.keyboard.press("Escape"); await p.evaluate(() => READER.jump("o2")); await p.locator("#bside").click(); await wait(2600); await p.evaluate(() => { document.querySelector("#back").hidden = true; });
const pick = (a, z) => p.evaluate(([a, z]) => { const L = [...document.querySelectorAll(".textLayer span")], f = (w) => L.find((s) => s.textContent.includes(w)), A = f(a), Z = f(z), r = document.createRange(); r.setStart(A.firstChild, A.textContent.indexOf(a)); r.setEnd(Z.firstChild, Z.textContent.indexOf(z) + z.length); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }, [a, z]);
await pick("운동 에너지와", "변하지 않는다"); await p.locator("#selbar").waitFor(); await p.locator("#selbar [data-a=memo]").click(); await p.keyboard.type("에너지 보존. 5장에서 다시 쓴다"); await p.evaluate(() => document.activeElement.blur());
await pick("물체가 평형 위치를", "에너지이고"); await wait(600); await keep(3);
await b.close();
