// npm run latex -- new <term>/<id>     lecture notes as a typeset PDF: puts the style and a worked sample into courses/<term>/<id>/latex/
// npm run latex -- <term>/<id>         builds every notes-<lang>.tex there, compares the two editions, and puts the PDF with its source
//                                      into pdf/, where the site shows it as a document of the course (guide/latex.md)
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { ENGINE, LANGS, ROOT, loadCourse, readJson, termLabel } from "./config.mjs";

const args = process.argv.slice(2), make = args[0] === "new", [term, id] = (args[make ? 1 : 0] || "").split("/");
const stop = (m) => { console.log(m); process.exit(1); };
if (!id || !fs.existsSync(path.join(ROOT, "courses", term, id, "course.json"))) stop("npm run latex -- [new] <term>/<id>   (guide/latex.md)");
const c = loadCourse(term, id), dir = path.join(c.dir, "latex"), out = path.join(dir, "build"), FROM = path.join(ENGINE, "tools/latex"), say = [];

if (make) {
  if (fs.existsSync(dir)) stop(`courses/${term}/${id}/latex exists already`);
  fs.mkdirSync(dir, { recursive: true });
  for (const f of ["coursenotes.sty", "figures.tex"]) fs.copyFileSync(path.join(FROM, f), path.join(dir, f));
  for (const l of c.languages) fs.writeFileSync(path.join(dir, `notes-${l}.tex`), fs.readFileSync(path.join(FROM, `notes-${l}.tex`), "utf8")
    .replace(/\\coursename\{[^}]*\}/, () => `\\coursename{${(l === "en" && c.name_en) || c.name}}`).replace(/\\term\{[^}]*\}/, () => `\\term{${termLabel(term, l)}}`));
  console.log(`courses/${term}/${id}/latex: ${fs.readdirSync(dir).join(", ")}. The text in it is a sample: replace it, then npm run latex -- ${term}/${id}`);
  process.exit(0);
}

const langs = LANGS.filter((l) => fs.existsSync(path.join(dir, `notes-${l}.tex`)));
if (!langs.length) stop(`no notes-<lang>.tex in courses/${term}/${id}/latex → npm run latex -- new ${term}/${id}`);
try { execFileSync("xelatex", ["--version"], { stdio: "ignore" }); } catch { stop("xelatex is not on this computer. Mac: brew install --cask mactex-no-gui. Windows: MiKTeX or TeX Live. Linux: texlive-xetex texlive-lang-korean texlive-latex-extra fonts-nanum. Ask the person first: it takes 1–6 GB"); }
fs.mkdirSync(out, { recursive: true });
const read = (f) => (fs.existsSync(f) ? fs.readFileSync(f, "utf8") : "");

/* ---------- build: as often as the contents and the references still move ---------- */
for (const l of langs) {
  const aux = () => ["aux", "toc", "out"].map((e) => read(path.join(out, `notes-${l}.${e}`))).join("\n");
  for (let i = 0, was = null; i < 5 && was !== aux(); i++) {
    was = aux();
    try { execFileSync("xelatex", ["-interaction=nonstopmode", "-halt-on-error", "-output-directory=build", `notes-${l}.tex`], { cwd: dir, stdio: "ignore" }); }
    catch { const log = read(path.join(out, `notes-${l}.log`)).split("\n"), k = log.findIndex((x) => x.startsWith("!")); stop(`notes-${l}.tex:\n${log.slice(Math.max(0, k), k + 8).join("\n")}`); }
  }
  const log = read(path.join(out, `notes-${l}.log`)).replace(/(.{79})\n/g, "$1");
  for (const m of new Set([...log.matchAll(/LaTeX Warning: (Reference|Citation|Label) [`']([^']+)'[^.]*?(undefined|multiply defined)/g)].map((m) => `${m[2]} ${m[3]}`))) say.push(`notes-${l}.tex: ${m}`);
  for (const m of log.matchAll(/Overfull \\hbox \((\d+)[\d.]*pt too wide\)[^\n]*?lines (\d+)/g)) if (+m[1] > 9) say.push(`notes-${l}.tex:${m[2]}  ${m[1]} pt wider than the page → break the formula or the line`);
}

/* ---------- the two editions are one document; the particle after a number follows how the number is read ---------- */
const labels = (l) => new Map([...read(path.join(out, `notes-${l}.aux`)).matchAll(/\\newlabel\{([^}]+)\}\{\{((?:[^{}]|\{[^{}]*\})*)\}/g)].filter((m) => !m[1].endsWith("@cref")).map((m) => [m[1], m[2].replace(/[{}]/g, "")]));
const N = Object.fromEntries(langs.map((l) => [l, labels(l)]));
if (langs.length === 2) {
  for (const [k, v] of N.ko) if (!N.en.has(k)) say.push(`label ${k} is only in notes-ko.tex`); else if (!k.startsWith("lec:") && N.en.get(k) !== v) say.push(`label ${k} is ${v} in Korean and ${N.en.get(k)} in English`);
  for (const k of N.en.keys()) if (!N.ko.has(k)) say.push(`label ${k} is only in notes-en.tex`);
}
if (N.ko) read(path.join(dir, "notes-ko.tex")).split("\n").forEach((row, i) => {
  for (const m of row.replace(/(^|[^\\])%.*$/, "$1").matchAll(/\\(?:eq)?ref\{([^}]+)\}\)?(은|는|이|가|을|를|과|와|으로|로)(?=[\s,.]|$)/g)) {
    const d = +(/(\d)\D*$/.exec(N.ko.get(m[1]) || "")?.[1] ?? NaN); if (Number.isNaN(d)) continue;
    const shut = [0, 1, 3, 6, 7, 8].includes(d), want = { 은: "는", 이: "가", 을: "를", 과: "와" }, pair = Object.entries(want).find((p) => p.includes(m[2])), right = pair ? pair[shut ? 0 : 1] : [0, 3, 6].includes(d) ? "으로" : "로";
    if (right !== m[2]) say.push(`notes-ko.tex:${i + 1}  (${N.ko.get(m[1])})${m[2]} → ${right}`);
  }
});

/* ---------- onto the site: the PDF, and beside it its source in one file, so that formulas copy as LaTeX ---------- */
const flat = (f, seen = []) => read(f).replace(/^([^%\n]*)\\input\{([^}]+)\}/gm, (all, before, n) => { const g = path.join(dir, /\.\w+$/.test(n) ? n : `${n}.tex`); return fs.existsSync(g) && !seen.includes(g) ? before + flat(g, [...seen, g]).replace(/\\endinput[\s\S]*$/, "") : all; });
const own = fs.readdirSync(dir).filter((f) => f.endsWith(".sty")).flatMap((f) => read(path.join(dir, f)).split("\n").filter((r) => /^\\(?:re)?newcommand\{\\[A-Za-z]+\}(\[\d\])?\{.*\}\s*(%.*)?$/.test(r) && !/@/.test(r)));
fs.mkdirSync(path.join(c.dir, "pdf"), { recursive: true });
const cj = path.join(c.dir, "course.json"), course = readJson(cj), NAME = { ko: "Notes-KO", en: "Notes-EN" };
for (const l of langs) {
  fs.copyFileSync(path.join(out, `notes-${l}.pdf`), path.join(c.dir, "pdf", `${NAME[l]}.pdf`));
  fs.writeFileSync(path.join(c.dir, "pdf", `${NAME[l]}.tex`), flat(path.join(dir, `notes-${l}.tex`)).replace("\\begin{document}", () => `${own.join("\n")}\n\\begin{document}`));
  console.log(`pdf/${NAME[l]}.pdf  ${/\((\d+) pages?/.exec(read(path.join(out, `notes-${l}.log`)).replace(/(.{79})\n/g, "$1"))?.[1] || "?"} pages`);
}
const had = (course.pdfs ||= []).find((p) => p.id === "notes"), entry = { id: "notes", tab: "PDF", ...Object.fromEntries(langs.map((l) => [l, `${NAME[l]}.pdf`])) };
if (!had) { course.pdfs.unshift(entry); fs.writeFileSync(cj, JSON.stringify(course, null, 2) + "\n"); console.log('course.json: "pdfs" names it, the site shows it under the tab "PDF"'); } else if (langs.some((l) => had[l] !== entry[l])) { Object.assign(had, entry, { tab: had.tab }); fs.writeFileSync(cj, JSON.stringify(course, null, 2) + "\n"); }
for (const s of say) console.log(s);
console.log(say.length ? `${say.length} to correct` : "ok"); process.exit(say.length ? 1 : 0);
