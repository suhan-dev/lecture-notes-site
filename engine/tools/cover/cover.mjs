// node engine/tools/cover/cover.mjs <term>/<id> …     renders the cover of a course: its name and drawing in foil on cloth of its colour → cover.webp
// node engine/tools/cover/cover.mjs plain <colour> …   the cloth without anything on it → engine/theme/covers/<colour>.webp
// Optional: without a cover.webp the site lays drawing and name on the plain cloth itself. Needs playwright, and the Python of
// book.py (PYTHON=<path to it>). About a minute a cover.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { ENGINE, loadSite } from "../../config.mjs";

const args = process.argv.slice(2), plain = args[0] === "plain", tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cover-"));
const foil = (hue) => ({ copper: "pearl", ochre: "pearl", slate: "silver" })[hue] || "gold";
const courses = plain ? [] : loadSite().terms.flatMap((t) => t.courses).filter((c) => args.includes(`${c.term}/${c.id}`));
if (!args.length || (!plain && courses.length !== args.length)) { console.log("node engine/tools/cover/cover.mjs <term>/<id> … | plain <colour> …"); process.exit(1); }

// the plates: white is foil
if (courses.length) {
  const { chromium } = createRequire(import.meta.url)("playwright"), b = await chromium.launch(), p = await b.newPage({ viewport: { width: 600, height: 800 }, deviceScaleFactor: 3 });
  const css = fs.readFileSync(path.join(ENGINE, "theme/style.css"), "utf8");
  for (const c of courses) {
    await p.setContent(`<style>${css}</style><style>*{animation:none!important}body{margin:0;background:#000;--ink:#fff;--mid:#d8d8d8;--c:#fff;--paper:#000;--tint:.5;--w:2.9}body>div{width:600px;height:800px;display:grid;place-items:center}svg{width:600px!important;height:auto!important;max-width:none!important;display:block}</style><div class="fig">${fs.readFileSync(c.figureFile, "utf8")}</div>`);
    await p.screenshot({ path: path.join(tmp, `${c.id}.png`) });
    await p.setContent(`<body style="margin:0;background:#000;color:#fff;display:grid;place-items:center;height:120px;font:600 62px 'Noto Serif CJK KR','Noto Serif KR',serif;letter-spacing:.06em;white-space:nowrap"><span>${c.name.replace(/[<&]/g, "")}</span></body>`);
    await p.evaluate(() => { const s = document.querySelector("span"), w = s.offsetWidth; if (w > 560) s.style.fontSize = `${62 * 560 / w}px`; return document.fonts.ready; });
    await p.screenshot({ path: path.join(tmp, `t-${c.id}.png`), clip: { x: 0, y: 0, width: 600, height: 120 } });
  }
  await b.close();
}
const jobs = plain ? args.slice(1).map((hue) => ({ name: "blank", hue, to: path.join(ENGINE, "theme/covers", `${hue}.webp`) })) : courses.map((c) => ({ name: c.id, hue: c.hue, c, to: path.join(c.dir, "cover.webp") }));
for (const j of jobs) {
  execFileSync(process.env.PYTHON || "python3", [path.join(import.meta.dirname, "book.py"), tmp, tmp, `${j.name}:${j.hue}:${foil(j.hue)}`, "--w", "620", "--spp", "40"], { stdio: ["ignore", "ignore", "inherit"] });
  fs.copyFileSync(path.join(tmp, `${j.name}.webp`), j.to);
  if (j.c) { // the name on the cover, so that engine/check.mjs notices when the course is renamed
    const f = path.join(j.c.dir, "course.json"), d = JSON.parse(fs.readFileSync(f, "utf8"));
    fs.writeFileSync(f, JSON.stringify({ ...d, cover: j.c.name }, null, 2) + "\n");
  }
  console.log(path.relative(process.cwd(), j.to));
}
fs.rmSync(tmp, { recursive: true, force: true });
