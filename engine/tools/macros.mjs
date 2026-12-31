// node engine/tools/macros.mjs <term>    Once, beside ported.mjs: the old repositories of courses/<term>/sources.json keep their
// own commands in .sty and .tex files, and the text of the PDFs still holds them. This collects them into
// courses/<term>/macros.json, so that the porting can write them out without the old clones. A clone is looked for at
// ../<repository name>. A command whose body draws a picture becomes [그림]; one the material never uses stays out.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { ROOT } from "../config.mjs";
import { PICTURE, readMacros } from "../tex.mjs";

const term = process.argv[2] || "2026-2", dir = path.join(ROOT, "courses", term);
const sources = JSON.parse(fs.readFileSync(path.join(dir, "sources.json"), "utf8"));
const DRAW = /\\begin\{(tikzpicture|pgfpicture|circuitikz|feynman)\}|\\tikz|\\includegraphics|\\node\b|\\draw\b/;
const out = {};
for (const [id, src] of Object.entries(sources)) {
  const clone = path.join(ROOT, "..", src.repo.split("/")[1]);
  if (!fs.existsSync(clone)) { console.log(id, "no clone at", clone); continue; }
  const files = [];
  (function walk(d, deep = 0) {
    for (const f of fs.readdirSync(d, { withFileTypes: true })) {
      if (f.name === ".git" || f.name === "node_modules" || f.name === src.folder) continue;
      const p = path.join(d, f.name);
      if (f.isDirectory() && deep < 3) walk(p, deep + 1);
      else if (/\.(sty|tex|cls)$/.test(f.name)) files.push(p);
    }
  })(clone);
  const all = {};
  for (const f of files) {
    const tex = fs.readFileSync(f, "utf8");
    Object.assign(all, readMacros(tex));
    // one with an optional argument is left out by readMacros; when it draws, its name is enough
    for (const m of tex.matchAll(/\\(?:re)?(?:new|provide)command\*?\s*\{?(\\[A-Za-z@]+)\}?\s*\[\d\]\s*\[[^\]]*\]\s*\{/g)) {
      const body = tex.slice(m.index + m[0].length, m.index + m[0].length + 400);
      if (DRAW.test(body)) all[m[1]] = PICTURE;
    }
  }
  // only the ones the material itself uses, so that the file stays small and says what it is for. The material is the LaTeX
  // of the old site, never the text this tool writes: that text is the result, and filtering on it would undo the work.
  const gz = path.join(dir, id, "site/assets/qa/notes-text.json.gz");
  let seen = "";
  if (fs.existsSync(gz)) for (const d of Object.values(JSON.parse(zlib.gunzipSync(fs.readFileSync(gz))).docs)) seen += d.units.map((u) => u.x).join("\n");
  else seen = Object.keys(all).join(" "); // no LaTeX beside the PDFs: keep them all
  const keep = {};
  for (const [name, body] of Object.entries(all)) if (new RegExp(`\\${name}(?![a-zA-Z])`).test(seen)) keep[name] = DRAW.test(body) ? PICTURE : body;
  if (Object.keys(keep).length) out[id] = keep;
  console.log(id, files.length, "files,", Object.keys(keep).length, "commands");
}
fs.writeFileSync(path.join(dir, "macros.json"), JSON.stringify(out, null, 1) + "\n");
