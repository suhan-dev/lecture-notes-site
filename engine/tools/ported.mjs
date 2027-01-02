// node engine/tools/ported.mjs <term> [course …]    Once, after a finished site has been put into courses/<term>/<id>/site/: reads the text of its
// PDFs, with the LaTeX of assets/qa/notes-text.json.gz where there is one, into courses/<term>/<id>/text/. The build then only copies it.
// Run it again for a course whose PDF was replaced. The source may be that of an earlier edition: its sections are put in the order of the PDF first.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { ROOT } from "../config.mjs";
import { pdfText, readPdf } from "../pdf.mjs";

const term = path.join(ROOT, "courses", process.argv[2] || "");
// the old repositories' own commands, collected once by tools/macros.mjs
const own = fs.existsSync(path.join(term, "macros.json")) ? JSON.parse(fs.readFileSync(path.join(term, "macros.json"), "utf8")) : {};
const letters = (s) => String(s || "").replace(/[^\p{L}]/gu, "").toLowerCase();
function inOrder(units, heads) { // a section with what follows it, by the place of its title among the bookmarks
  const at = heads.map((h) => letters(h.title)), blocks = [];
  for (const u of units) { const k = u.k === "section" ? at.indexOf(letters(u.t)) : -1; if (k >= 0 || !blocks.length) blocks.push({ k, list: [u] }); else blocks.at(-1).list.push(u); }
  return blocks.sort((a, b) => a.k - b.k).flatMap((b) => b.list);
}
const only = process.argv.slice(3);
for (const id of fs.readdirSync(term).filter((x) => !only.length || only.includes(x))) {
  const site = path.join(term, id, "site"), out = path.join(term, id, "text"), cfg = path.join(term, id, "course.json");
  if (!fs.existsSync(site)) continue;
  const pdfs = fs.readdirSync(site).filter((f) => f.endsWith(".pdf")), gz = path.join(site, "assets/qa/notes-text.json.gz");
  const docs = fs.existsSync(gz) ? JSON.parse(zlib.gunzipSync(fs.readFileSync(gz))).docs : {}, course = fs.existsSync(cfg) ? JSON.parse(fs.readFileSync(cfg, "utf8")).name : id;
  fs.rmSync(out, { recursive: true, force: true });
  if (pdfs.length) fs.mkdirSync(out);
  for (const f of pdfs) {
    const file = path.join(site, f), d = docs[f], t = pdfText(file, d ? inOrder(d.units, readPdf(file).heads).map((u) => u.x).join("\n\n") : "", { ...own[id], ...d?.macros });
    fs.writeFileSync(path.join(out, f.replace(/\.pdf$/, ".json")), JSON.stringify({ course, title: f.slice(0, -4).replace(/_/g, " "), ...t }));
    console.log(id, f, t.sections.length, t.tex ? (t.source ? "source in one piece" : "source") : "PDF only", t.broken ? `${t.broken} as text` : "");
  }
}
