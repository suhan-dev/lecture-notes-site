// npm run book                                  the textbooks of this site: problems, answers, what comes next
// npm run book -- new <id> "Name" <pdf> [<term>/<course>]     a textbook of your own: its PDF goes to books/<id>/sources/ (never committed)
// npm run book -- scan <id> [--keep]            finds chapters, sections and problems in the PDF → index.json. --keep: only the problems, the chapters stay as you wrote them
// npm run book -- look <id> <chapter>           pictures of the pages with problems, every problem marked: check them, correct index.json
// npm run book -- text <id> <problem> …         the text of these problems and a picture of each, to write the answers from
// npm run book -- start <id> <chapter>          answers/<chapter>.<lang>.md in the right form, for the problems without an answer
// npm run book -- check <id> [<chapter>]        index and answers: gaps, wrong order, wording taken over from the book
// What to do in which order: guide/textbook.md. Pages are counted from the first page of the PDF; heights are parts of the page, 0 at the top.
import fs from "node:fs";
import path from "node:path";
import * as mupdf from "mupdf";
import { LANGS, ROOT, readJson } from "./config.mjs";
import { answerFile, answersOf, places, problems, readAnswers } from "./book-page.mjs";
import { findProblems, openPdf, readLines, scanBook } from "./scan-book.mjs";

const [what, id, ...rest] = process.argv.slice(2), siteFile = path.join(ROOT, "site.json"), site = readJson(siteFile);
const stop = (m) => { console.log(m); process.exit(1); }, save = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); }, rel = (f) => path.relative(ROOT, f);
const dir = (x) => path.join(ROOT, "books", x), indexFile = (x) => path.join(dir(x), "index.json");
/** one line a chapter, a section, a problem: easy to correct by hand */
function write(x, ix) {
  const J = JSON.stringify, list = (a, f, pad) => (a.length ? `[\n${a.map((v) => pad + f(v)).join(",\n")}\n${pad.slice(2)}]` : "[]");
  const chapter = (c) => { const { secs = [], probs = [], ...head } = c; return `{ ${J(head).slice(1, -1)},\n      "secs": ${list(secs, J, "        ")},\n      "probs": ${list(probs, J, "        ")} }`; };
  save(indexFile(x), `{\n  "form": ${J(ix.form)},\n  "extra": ${list(ix.extra || [], J, "    ")},\n  "toc": ${list(ix.toc, chapter, "    ")}\n}\n`);
}
const index = (x) => (fs.existsSync(indexFile(x)) ? readJson(indexFile(x)) : stop(`books/${x}/index.json is missing → npm run book -- scan ${x}`));
function pdfOf(x, need = true) {
  const d = path.join(dir(x), "sources"), f = fs.existsSync(d) ? fs.readdirSync(d).filter((n) => /\.pdf$/i.test(n)) : [];
  if (!f.length && need) stop(`no PDF in books/${x}/sources/. It stays on the computer of the person: ask for the file and put it there`);
  return f.length ? path.join(d, f[0]) : null;
}
const langsOf = (b) => b.languages || site.languages || ["ko"];

/* ---------- what there is ---------- */
function state(x) {
  const b = readJson(path.join(dir(x), "book.json"));
  if (!fs.existsSync(indexFile(x))) return console.log(`${x}  ${b.name}: ${fs.existsSync(path.join(dir(x), "site")) || (b.pdfs || []).length ? "a finished viewer" : `no index → npm run book -- scan ${x}`}`);
  const ix = index(x), P = problems(ix), A = readAnswers(dir(x), ix), done = Object.fromEntries(langsOf(b).map((l) => [l, new Set(A[l].flatMap(answersOf).filter((a) => a.parts.length).map((a) => a.n))]));
  console.log(`${x}  ${b.name}: ${ix.toc.length} chapters, ${P.length} problems, answers ${langsOf(b).map((l) => `${l} ${done[l].size}`).join(", ")}`);
  const open = ix.toc.map((c) => [c.n, (c.probs || []).filter((q) => langsOf(b).some((l) => !done[l].has(q.n))).map((q) => q.n)]).filter(([, l]) => l.length);
  if (open.length && P.length) console.log(`  without an answer: ${open.slice(0, 6).map(([n, l]) => `chapter ${n} (${l.length}: ${l[0]}${l.length > 1 ? ` … ${l.at(-1)}` : ""})`).join(", ")}${open.length > 6 ? ` and ${open.length - 6} more chapters` : ""}`);
}

/* ---------- pictures ---------- */
const RGB = mupdf.ColorSpace.DeviceRGB, FONT = new mupdf.Font("Helvetica-Bold");
const sheet = (w, h) => { const p = new mupdf.Pixmap(RGB, [0, 0, Math.ceil(w), Math.ceil(h)], false); p.clear(255); return p; };
function label(dev, s, x, y, size, color) { const t = new mupdf.Text(); t.showString(FONT, [size, 0, 0, -size, x, y], s); dev.fillText(t, mupdf.Matrix.identity, RGB, color, 1); }
function rect(dev, x0, y0, x1, y1, color, alpha = 1) { const p = new mupdf.Path(); p.moveTo(x0, y0); p.lineTo(x1, y0); p.lineTo(x1, y1); p.lineTo(x0, y1); p.closePath(); dev.fillPath(p, false, mupdf.Matrix.identity, RGB, color, alpha); }
/** two pages side by side; the strip at the left of each problem runs from its first to its last line */
function marked(pdf, ix, pages, P, out) {
  const W = 760, files = [];
  for (let i = 0; i < pages.length; i += 2) {
    const two = pages.slice(i, i + 2).map((n) => { const page = pdf.loadPage(n - 1), b = page.getBounds(), k = W / (b[2] - b[0]); return { n, page, b, k, h: (b[3] - b[1]) * k }; }), H = Math.max(...two.map((x) => x.h)) + 26;
    const pix = sheet(W * two.length, H);
    two.forEach((x, j) => {
      const dev = new mupdf.DrawDevice(mupdf.Matrix.identity, pix), X = j * W; x.page.run(dev, [x.k, 0, 0, x.k, X - x.b[0] * x.k, 26 - x.b[1] * x.k]);
      rect(dev, X, 0, X + W, 24, [.12, .14, .18]); label(dev, `PDF page ${x.n}, printed ${x.n - ix.form.shift}`, X + 10, 17, 14, [1, 1, 1]);
      P.forEach((q, m) => places(ix, q).forEach(([p, y0, y1, c0, c1], nth) => { if (p !== x.n) return; const c = m % 2 ? [.05, .35, .8] : [.85, .15, .1], a = 26 + y0 * x.h, b = 26 + Math.min(y1, .985) * x.h; rect(dev, X + c0 * W - 7, a, X + c0 * W - 3, b, c); rect(dev, X + c0 * W - 7, a - 1, X + c1 * W, a, c, .6); if (!nth) { rect(dev, X + c0 * W - 50, a, X + c0 * W - 8, a + 16, c); label(dev, q.n, X + c0 * W - 47, a + 12, q.n.length > 4 ? 10 : 13, [1, 1, 1]); } }));
      dev.close();
    });
    const f = path.join(out, `pages-${pages[i]}${two[1] ? `-${pages[i + 1]}` : ""}.png`); save(f, pix.asPNG()); files.push(rel(f));
  }
  return files;
}
function picture(pdf, ix, q, f) {
  const W = 900, R = places(ix, q).map(([p, y0, y1, c0, c1]) => { const page = pdf.loadPage(p - 1), b = page.getBounds(), w = b[2] - b[0], h = b[3] - b[1], k = W / ((c1 - c0) * w), lines = readLines(pdf, p, p).filter((l) => l.y >= y0 - .004 && l.y < y1 - .003 && l.b < .965), low = y1 < 1 ? y1 : Math.min(1, Math.max(y0 + .02, ...lines.map((l) => l.b)) + .012); return { page, b, w, h, k, y0: Math.max(0, y0 - .004), low, c0 }; });
  const H = R.map((r) => (r.low - r.y0) * r.h * r.k), pix = sheet(W, H.reduce((a, b) => a + b, 0)); let y = 0;
  R.forEach((r, i) => { const part = new mupdf.Pixmap(RGB, [0, Math.floor(y), W, Math.ceil(y + H[i])], false); part.clear(255); const clip = new mupdf.Path(); clip.moveTo(0, y); clip.lineTo(W, y); clip.lineTo(W, y + H[i]); clip.lineTo(0, y + H[i]); clip.closePath();
    const dev = new mupdf.DrawDevice(mupdf.Matrix.identity, pix); dev.clipPath(clip, false, mupdf.Matrix.identity); r.page.run(dev, [r.k, 0, 0, r.k, -(r.b[0] + r.c0 * r.w) * r.k, y - (r.b[1] + r.y0 * r.h) * r.k]); dev.popClip(); dev.close(); y += H[i]; });
  save(f, pix.asPNG()); return rel(f);
}
const textOf = (pdf, ix, q) => places(ix, q).flatMap(([p, y0, y1, c0, c1]) => readLines(pdf, p, p).filter((l) => (l.y + l.b) / 2 >= y0 - .002 && (l.y + l.b) / 2 < y1 - .002 && l.x >= c0 - .03 && l.x < c1 && l.y > .05 && l.y < .955)).map((l) => l.text).join("\n");

/* ---------- is the index right, are the answers our own words ---------- */
function look(x, only) {
  const ix = index(x), b = readJson(path.join(dir(x), "book.json")), say = [], f = ix.form, A = readAnswers(dir(x), ix), pdf = pdfOf(x, false) && openPdf(pdfOf(x));
  const P = problems(ix).filter((q) => !only || q.ch === only), seen = new Set(); let last = null;
  for (const q of problems(ix)) {
    if (seen.has(q.n)) say.push(`${q.n} stands in the index twice`); seen.add(q.n);
    if (q.p < 1 || q.p > f.pages || q.y < 0 || q.y >= 1) say.push(`${q.n}: page ${q.p}, height ${q.y} is outside the PDF`);
    if (last && last.ch === q.ch && !q.box && (q.p < last.p || (q.p === last.p && q.y <= last.y))) say.push(`${q.n} stands before ${last.n}`);
    const k = (v) => +v.n.split(".").at(-1); if (last && last.ch === q.ch && k(q) > k(last) + 1) say.push(`between ${last.n} and ${q.n} ${k(q) - k(last) - 1} number(s) are missing: look at page ${last.p}`);
    last = q;
  }
  for (const c of ix.toc) if (!(c.probs || []).length) say.push(`chapter ${c.n} has no problems: right, or look at its last pages`);
  const words = (s) => (s.normalize("NFKC").toLowerCase().replace(/\$[^$]*\$/g, " ").match(/[a-z]{2,}|[가-힣]+/g) || []);
  if (pdf) for (const l of LANGS) for (const doc of A[l]) for (const a of answersOf(doc)) {
    const q = P.find((v) => v.n === a.n); if (!q) continue;
    const own = words(doc.body.split("\n").slice(a.q.line - doc.offset, a.q.end - 1 - doc.offset).join(" ")), N = 9, theirs = ` ${words(textOf(pdf, ix, q)).join(" ")} `;
    for (let i = 0; i + N <= own.length; i++) if (theirs.includes(` ${own.slice(i, i + N).join(" ")} `)) { say.push(`${a.n} (${l}): "${own.slice(i, i + N).join(" ")}" is the book's wording → say what is given and asked in your own words`); break; }
  }
  return say;
}

/* ---------- commands ---------- */
if (!what) { if (!(site.books || []).length) console.log('no textbook yet → npm run book -- new <id> "Name" <pdf> [<term>/<course>]'); for (const x of site.books || []) state(x); } else if (!/^[a-z0-9-]{1,40}$/.test(id || "")) stop("npm run book -- new | scan | look | text | start | check <id: a-z 0-9 -> …   (guide/textbook.md)");
else if (what === "new") {
  const [name, pdf, course] = rest;
  if (!name || !pdf || !fs.existsSync(pdf) || !/\.pdf$/i.test(pdf)) stop('npm run book -- new <id> "Name" <file.pdf> [<term>/<course>]');
  if (fs.existsSync(path.join(dir(id), "book.json"))) stop(`books/${id} exists already`);
  if (course && !fs.existsSync(path.join(ROOT, "courses", course, "course.json"))) stop(`courses/${course} does not exist`);
  save(path.join(dir(id), "book.json"), JSON.stringify({ name, full: "", lang: "en", ...(course && { course }) }, null, 2) + "\n");
  const to = path.join(dir(id), "sources", path.basename(pdf)); fs.mkdirSync(path.dirname(to), { recursive: true }); if (path.resolve(pdf) !== to) fs.copyFileSync(pdf, to);
  (site.books ||= []).push(id); fs.writeFileSync(siteFile, JSON.stringify(site, null, 2) + "\n");
  console.log(`books/${id}/book.json written. Put author, title, edition and year into "full", the language of the book into "lang". Next: npm run book -- scan ${id}`);
} else if (what === "scan") {
  let r; const old = fs.existsSync(indexFile(id)) ? index(id) : null;
  if (rest.includes("--keep")) { if (!old) stop("no index.json to keep"); const pdf = openPdf(pdfOf(id)); r = { ...old, notes: ["chapters kept"], toc: findProblems(old.toc, readLines(pdf), old.form) }; }
  else { if (old && !rest.includes("--again")) stop(`books/${id}/index.json exists. Only the problems again, with your chapters: --keep. Everything from the start: --again`); r = scanBook(pdfOf(id)); }
  const f = r.form; console.log(`${f.pages} pages, sheet ${f.sheet.join(" × ")}, printed page = PDF page - ${f.shift}`); for (const n of r.notes) console.log(`- ${n}`);
  for (const c of r.toc) { const g = c.found || {}; console.log(`${c.n}  ${c.en}  page ${c.p}, ${(c.secs || []).length} sections, ${c.probs.length} problems${c.probs.length ? ` ${c.probs[0].n} … ${c.probs.at(-1).n} from page ${c.probs[0].p}${g.cols ? ", two columns" : ""}` : ""}${g.miss?.length ? `, NOT FOUND: ${g.miss.slice(0, 12).join(" ")}` : ""}${g.other?.length ? `; also there: ${g.other.join("; ")}` : ""}`); delete c.found; }
  write(id, r); console.log(`written: books/${id}/index.json. Next: npm run book -- look ${id} ${r.toc[0].n}`);
} else if (what === "look") {
  const ix = index(id), c = ix.toc.find((v) => v.n === rest[0]) || stop(`chapter? ${ix.toc.map((v) => v.n).join(" ")}`), P = problems(ix).filter((q) => q.ch === c.n), pdf = openPdf(pdfOf(id)), out = path.join(dir(id), "look", c.n); fs.rmSync(out, { recursive: true, force: true });
  let pages = [...new Set(P.flatMap((q) => places(ix, q).map((r) => r[0])))].sort((a, b) => a - b);
  if (!pages.length) { const end = (ix.toc[ix.toc.indexOf(c) + 1]?.p || ix.form.pages + 1) - 1; pages = [3, 2, 1, 0].map((d) => end - d).filter((p) => p >= c.p); console.log("no problem in the index: the last pages of the chapter"); }
  for (const f of marked(pdf, ix, pages, P, out)) console.log(f);
  console.log("Look at each: a strip for every problem, from its number to its last line. Wrong → correct p, y, end of that problem in index.json (wide: true when a figure is cut off), add what is missing, then look again.");
} else if (what === "text") {
  const ix = index(id), pdf = openPdf(pdfOf(id)), P = problems(ix).filter((q) => rest.includes(q.n) || rest.includes(q.ch)); if (!P.length) stop("which problems? 3.1 3.2, or 3 for the chapter");
  for (const q of P) console.log(`\n${q.n}  page ${q.p}  ${picture(pdf, ix, q, path.join(dir(id), "look", `${q.n}.png`))}\n${textOf(pdf, ix, q)}`);
} else if (what === "start") {
  const ix = index(id), b = readJson(path.join(dir(id), "book.json")), c = ix.toc.find((v) => v.n === rest[0]) || stop(`chapter? ${ix.toc.map((v) => v.n).join(" ")}`); if (!c.probs.length) stop(`chapter ${c.n} has no problems in the index`);
  for (const l of langsOf(b)) {
    const f = answerFile(dir(id), c.n, l), doc = readAnswers(dir(id), ix)[l].find((d) => d.n === c.n), has = new Set(doc ? answersOf(doc).map((a) => a.n) : []), N = c.probs.filter((q) => !has.has(q.n));
    const body = N.map((q) => `::: problem  {#prob:${q.n}}\n\n:::\n\n::: solution\n\n**${l === "ko" ? "답" : "Answer"}.** \n:::\n`).join("\n");
    if (N.length) save(f, doc ? `${fs.readFileSync(f, "utf8").trimEnd()}\n\n${body}` : `---\ntitle: ${l === "ko" ? c.ko || "" : c.en}\n---\n\n${body}`);
    console.log(`${rel(f)}  ${N.length ? `${N.length} problems to answer: ${N[0].n} … ${N.at(-1).n}` : "every problem is there"}`);
  }
} else if (what === "check") { const say = look(id, rest[0]); for (const s of say) console.log(s); console.log(say.length ? `${say.length} to look at` : "ok"); state(id); } else stop("npm run book -- new | scan | look | text | start | check   (guide/textbook.md)");
