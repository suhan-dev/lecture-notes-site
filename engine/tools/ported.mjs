// node engine/tools/ported.mjs <term>    Once, after a finished site has been put into courses/<term>/<id>/site/: reads the text of its
// PDFs, with the LaTeX of assets/qa/notes-text.json.gz where there is one, into courses/<term>/<id>/text/. The build then only copies it.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { ROOT } from "../config.mjs";
import { pdfText } from "../pdf.mjs";

const term = path.join(ROOT, "courses", process.argv[2] || "");
// the old repositories' own commands, collected once by tools/macros.mjs
const own = fs.existsSync(path.join(term, "macros.json")) ? JSON.parse(fs.readFileSync(path.join(term, "macros.json"), "utf8")) : {};
for (const id of fs.readdirSync(term)) {
  const site = path.join(term, id, "site"), out = path.join(term, id, "text"), cfg = path.join(term, id, "course.json");
  if (!fs.existsSync(site)) continue;
  const pdfs = fs.readdirSync(site).filter((f) => f.endsWith(".pdf")), gz = path.join(site, "assets/qa/notes-text.json.gz");
  const docs = fs.existsSync(gz) ? JSON.parse(zlib.gunzipSync(fs.readFileSync(gz))).docs : {}, course = fs.existsSync(cfg) ? JSON.parse(fs.readFileSync(cfg, "utf8")).name : id;
  fs.rmSync(out, { recursive: true, force: true });
  if (pdfs.length) fs.mkdirSync(out);
  for (const f of pdfs) {
    const d = docs[f], t = pdfText(path.join(site, f), d ? d.units.map((u) => u.x).join("\n\n") : "", { ...own[id], ...d?.macros });
    fs.writeFileSync(path.join(out, f.replace(/\.pdf$/, ".json")), JSON.stringify({ course, title: f.slice(0, -4).replace(/_/g, " "), ...t }));
    console.log(id, f, t.sections.length, t.tex ? (t.source ? "source in one piece" : "source") : "PDF only", t.broken ? `${t.broken} as text` : "");
  }
}
