// npm run check [-- course-path | file.md …]   Verifies every rule of guide/*.md that a program can verify.
// Prints one line per problem: file:line  what is wrong → how to fix it. Exit code 1 when there is one.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { DOUBT, ROOT, SETS, loadSite, readJson, HUES } from "./config.mjs";
import { parse, findLabel, tex, BLOCKS, NUMBERED, SUMMARY } from "./md.mjs";
import { CLASSES } from "./classes.mjs";
import { pdfNumbers } from "./pdf.mjs";
import { answerFile, answersOf, problems, readAnswers } from "./book-page.mjs";
import { FEATURES } from "./features.mjs";

const args = process.argv.slice(2), quiet = args.includes("--quiet");
const only = args.filter((a) => !a.startsWith("--")).map((a) => path.resolve(a));
const wanted = (f) => !only.length || only.some((o) => f === o || f.startsWith(o + path.sep) || o.startsWith(path.dirname(f) + path.sep));
const errs = [];
let files = 0;
const err = (file, line, msg) => errs.push(`${path.relative(ROOT, file)}${line ? `:${line}` : ""}  ${msg}`);

/* ---------- one file ---------- */
const PREFIX = { definition: "def", theorem: "thm", example: "ex", problem: "prob" };
// particles after a printed number: 1 일, 2 이, 3 삼 … decide 은/는, 이/가, 을/를, 과/와, 으로/로
const PAIRS = { 은: "는", 이: "가", 을: "를", 과: "와", 으로: "로" };
function particle(num, text) {
  const m = /^(은|는|이|가|을|를|과|와|으로|로)(?=[\s,.]|$)/.exec(text);
  if (!m) return null;
  const d = +num.at(-1), closed = [0, 1, 3, 6, 7, 8].includes(d), [a, b] = Object.entries(PAIRS).find((p) => p.includes(m[1]));
  const want = a === "으로" ? ([0, 3, 6].includes(d) ? a : b) : closed ? a : b;
  return want === m[1] ? null : [m[1], want];
}
const POLITE = /(습니다|입니다|합니다|됩니다|세요|이에요|예요|해요|어요|아요)(?=[.?!)\s]|$)/;
function checkDoc(doc, docs, set) {
  const { file, lang, meta } = doc, E = (l, m) => err(file, l, m), ln = doc.offset, hw = set === "homework", bk = set === "answers", sheet = hw || bk, keys = hw ? ["title", "for"] : bk ? ["title"] : ["title", "date"];
  if (!doc.hasMeta) return E(1, "no front matter → start the file with ---, title:, date:, ---");
  for (const k of Object.keys(meta)) if (!keys.includes(k)) E(1, `unknown front matter key "${k}" → only ${keys.join(" and ")}`);
  if (!meta.title) E(1, "no title → title: words of the topic");
  if (/^(\d+강|제\s*\d+|Lecture\s+\d+|\d+[.)])/i.test(meta.title || "")) E(1, "the title holds a number → the site adds it");
  if (set === "notes" ? !/^\d{4}-\d\d-\d\d$/.test(meta.date || "") : meta.date && !/^\d{4}-\d\d-\d\d$/.test(meta.date)) E(1, "date → the day of the class as YYYY-MM-DD");

  // shape: intro, numbered sections, summary
  const hs = doc.heads, first = doc.tokens[0];
  if (hs.some((h) => h.level === 1)) E(hs.find((h) => h.level === 1).line, "# heading → the title comes from the front matter, sections start with ##");
  if (hs.some((h) => h.level > 3)) E(hs.find((h) => h.level > 3).line, "#### heading → only ## and ###");
  if (bk) { if (first && first.type !== "block_open") E(ln + 1, "text before the first block → answers hold only ::: problem, solution and remark"); } else if (!first || first.type !== "paragraph_open") E(ln + 1, "no introduction → 1 paragraph of 2–4 sentences before the first heading");
  else if (set === "notes" && doc.tokens[3]?.type !== "heading_open") E(ln + 1, "introduction → one paragraph, then the first ##");
  if (set === "notes") {
    const h2 = hs.filter((h) => h.level === 2), sums = h2.filter((h) => h.summary);
    if (h2.length < 2) E(ln + 1, "fewer than one section → ## for each topic");
    if (sums.length !== 1 || !h2.at(-1)?.summary) E(h2.at(-1)?.line || 1, `the last section → ## ${SUMMARY[lang]}`);
    else {
      const i = doc.tokens.findIndex((t) => t.type === "heading_open" && t.meta.summary) + 3, rest = doc.tokens.slice(i);
      const items = rest.filter((t) => t.type === "list_item_open").length;
      if (rest[0]?.type !== "bullet_list_open" || rest.at(-1)?.type !== "bullet_list_close" || items < 3 || items > 7) E(sums[0].line, `${SUMMARY[lang]} → one list of 3–7 points and nothing else`);
    }
  } else if (!doc.blocks.some((b) => b.type === "problem")) E(ln + 1, "no ::: problem block");
  if (sheet && hs.length) E(hs[0].line, hw ? "heading → homework has only ::: problem, translation and solution, in the order of the sheet" : "heading → the answers to a book have only ::: problem, solution and remark");
  hs.forEach((h, i) => {
    if (/^(제?\s*\d+[.)장절]|\d+(\.\d+)+)/.test(h.text)) E(h.line, "heading holds a number → the site numbers it");
    if (h.level === 3 && !hs.slice(0, i).some((x) => x.level === 2)) E(h.line, "### before the first ##");
    if (/[.:]$/.test(h.text)) E(h.line, "heading ends with a mark → leave it out");
  });

  // blocks
  doc.blocks.forEach((b, i) => {
    if (!BLOCKS[b.type]) return E(b.line, `unknown block "${b.type}" → ${Object.keys(BLOCKS).join(", ")}`);
    if (!b.closed) E(b.line, `::: ${b.type} is not closed → a line with only :::`);
    if (NUMBERED.has(b.type) && !b.title) E(b.line, `::: ${b.type} without a title → ::: ${b.type} Title {#${PREFIX[b.type]}:key}`);
    const part = sheet && b.type === "solution" && !b.label && /^[a-z0-9]{1,4}$/i.test(b.title); // ::: solution a
    if (!NUMBERED.has(b.type) && (b.title || b.label) && !part) E(b.line, sheet && b.type === "solution" ? "::: solution → only the part: ::: solution a" : `::: ${b.type} takes no title and no label`);
    if (b.label && PREFIX[b.type] && !b.label.startsWith(PREFIX[b.type] + ":")) E(b.line, `label ${b.label} → {#${PREFIX[b.type]}:key}`);
    const prev = doc.blocks[i - 1]?.type;
    if (b.type === "proof" && prev !== "theorem") E(b.line, "proof → directly after its theorem");
    if (b.type === "solution" && !(sheet ? ["problem", "translation", "solution"] : ["example", "problem"]).includes(prev)) E(b.line, "solution → directly after its example or problem");
    if (["example", "problem"].includes(b.type) && doc.blocks[i + (hw && doc.blocks[i + 1]?.type === "translation" ? 2 : 1)]?.type !== "solution") E(b.line, `${b.type} without a solution → ::: solution directly after it`);
    if (b.type === "translation" && !(hw && prev === "problem")) E(b.line, "translation → only in homework, directly after its problem");
    if (bk && b.type === "problem" && !/^prob:[\w.]+$/.test(b.label)) E(b.line, "problem without its number in the book → {#prob:3.12}");
    if (bk && b.type === "remark" && prev !== "solution") E(b.line, "remark → once, after the last solution of its problem");
    if (bk && !["problem", "solution", "remark"].includes(b.type)) E(b.line, `${b.type} → only problem, solution and remark here`);
    if (bk && b.type === "problem" && !doc.body.split("\n").slice(b.line - doc.offset, b.end - 1 - doc.offset).join("").trim()) E(b.line, `${b.label} says nothing → what is given and what is asked, in your own words, 1–3 sentences`);
    if (hw && b.type === "problem" && !b.label) E(b.line, "problem without a label → {#prob:1}, {#prob:2} … as on the sheet");
    if (sheet && b.type === "solution") {
      if (prev === "solution" && (!b.title || !doc.blocks[i - 1].title)) E(b.line, "several solutions of one problem → each with its part: ::: solution a, ::: solution b");
      const bold = doc.tokens.filter((t) => t.type === "inline" && t.map[0] + 1 + ln > b.line && t.map[0] + 1 + ln < b.end).map((t) => /^\*\*([^*]+)\.\*\*/.exec(t.content)?.[1]).filter(Boolean);
      const last = doc.blocks[i + 1]?.type !== "solution"; // the meaning closes a problem, not every part of it
      const need = (lang === "ko" ? ["풀이 방향", "답", "결과의 뜻"] : ["Approach", "Answer", "Meaning"]).slice(bk ? 1 : 0, last && hw ? 3 : 2), miss = need.filter((w) => !bold.includes(w));
      if (miss.length) E(b.line, `solution without ${miss.join(", ")} → a paragraph that begins with **${miss[0]}.**`);
    }
  });

  // math
  const mathErr = (l, src, display) => tex(src, display, (m) => E(l, `KaTeX: ${m}`));
  for (const q of doc.eqs) {
    mathErr(q.line, q.tex, true);
    // the longest line of the formula, in printed characters
    const line = q.tex.split("\\\\").sort((x, y) => y.length - x.length)[0].replace(/\\(begin|end)\{[a-z]+\*?\}(\{[^}]*\})?|&/g, "");
    const html = tex(line, true).replace(/<span class="katex-mathml">.*?<\/math><\/span>/s, ""), wide = html.replace(/<[^>]+>|\s/g, "").length;
    if (wide > 60 && !html.includes('class="bad"')) E(q.line, `formula of ${wide} characters in one line → break it with \\begin{aligned}, a phone shows about 35`);
    if (/\\tag\b/.test(q.tex)) E(q.line, "\\tag → \\label{eq:key}, the site numbers it");
    if (/\\begin\{(equation|align|gather|eqnarray)\*?\}/.test(q.tex)) E(q.line, "equation/align/gather → $$ with \\begin{aligned} or \\begin{gathered}");
    if (q.labels.length > 1) E(q.line, "two labels in one formula → one number for each $$ block");
    for (const l of q.labels) if (!/^eq:[a-z0-9-]+$/.test(l)) E(q.line, `label ${l} → eq:lower-case-key`);
  }
  let theirs = false; // the wording of a sheet stays as it is
  for (const t of doc.tokens) {
    if (/^block_/.test(t.type)) theirs = hw && t.type === "block_open" && t.meta.type === "problem";
    if (t.type !== "inline") continue;
    const at = t.map ? t.map[0] + 1 + ln : 0;
    const walk = (ks) => { for (const [i, k] of (ks || []).entries()) {
      if (k.type === "ref" && lang === "ko" && ks[i + 1]?.type === "text") {
        const f = findLabel(k.meta.key, doc, docs), p = f?.num && particle(f.num, ks[i + 1].content);
        if (p) E(at, `\\${k.meta.kind}{${k.meta.key}} is ${f.num}: "${p[0]}" → "${p[1]}"`);
      }
      if (k.type === "math_inline") mathErr(at, k.content, false);
      if (k.type === "text") {
        if (/(^|[^\\])\$/.test(k.content)) E(at, `stray $ → no space inside $…$, one line, \\$ for a dollar sign`);
        if (/\\\(|\\\[|\\begin|\\frac/.test(k.content)) E(at, "TeX outside math → $…$ or $$");
        if (/<\/?[a-z][^>]*>/i.test(k.content)) E(at, "HTML → Markdown only");
        if (!theirs && /[\u2014]|\p{Extended_Pictographic}/u.test(k.content)) E(at, "em dash, arrow or emoji sign → words");
        if (!theirs && lang === "ko" && POLITE.test(k.content)) E(at, `"${k.content.match(POLITE)[0]}" → plain style (-다)`);
      }
      walk(k.children);
    } };
    walk(t.children);
  }

  // labels and references
  for (const d of doc.dupes) E(d.line, `label ${d.label} is used twice`);
  for (const r of doc.refs) {
    const f = findLabel(r.key, doc, docs);
    if (!f) E(r.line, `\\${r.kind}{${r.key}} has no target`);
    else {
      f.hit.used = true;
      if ((r.kind === "eqref") !== (f.kind === "eq")) E(r.line, `\\${r.kind}{${r.key}} → ${f.kind === "eq" ? "\\eqref" : "\\ref"}`);
    }
  }

  // figures
  const dir = path.dirname(file);
  for (const f of doc.figs) {
    if (!f.caption.trim()) E(f.line, "figure without a caption → ![caption](figures/name.svg)");
    if (!/^figures\/[a-z0-9-]+(\.cut)?\.(svg|png|jpg|webp)$/.test(f.src)) E(f.line, `${f.src} → figures/lower-case-name.svg (name.cut.svg cut out of a PDF, png jpg webp for photos)`);
    else if (hw && !f.src.startsWith(`figures/${String(doc.n).padStart(2, "0")}-`)) E(f.line, `${f.src} → figures/${String(doc.n).padStart(2, "0")}-name, the number of the homework first`);
    else if (!fs.existsSync(path.join(dir, f.src))) E(f.line, `${f.src} does not exist → npm run draw`);
  }
  for (const t of doc.tokens) if (t.type === "inline" && !t.meta?.figure && (t.children || []).some((k) => k.type === "image")) E(t.map[0] + 1 + ln, "picture inside a paragraph → a paragraph of its own");
  files++;
}

/* ---------- the two editions ---------- */
function checkPair(a, b) {
  const E = (m) => err(b.file, 0, `differs from ${path.basename(a.file)}: ${m}`);
  const [ta, tb] = [a, b].map((d) => d.blocks.filter((x) => x.type === "translation")), [pa, pb] = [a, b].map((d) => d.blocks.filter((x) => x.type === "problem"));
  if (ta.length || tb.length) { // homework: the sheet's own words in both, a translation in the edition of the other language
    if (ta.length && tb.length) E("both have ::: translation → only the edition whose language is not the sheet's");
    else if ((ta.length || tb.length) !== pa.length) E(`${ta.length || tb.length} translations of ${pa.length} problems`);
    const own = (d, p) => d.body.split("\n").slice(p.line - d.offset, p.end - 1 - d.offset).filter((l) => !l.startsWith("![")).join(" ").replace(/\s+/g, " ").trim();
    pa.forEach((p, i) => { if (pb[i] && own(a, p) !== own(b, pb[i])) E(`the wording of problem ${i + 1} → the sheet's own words in both editions`); });
    for (const d of [a, b]) { const inside = (x) => d.blocks.some((y) => y.type === "translation" && x.line >= y.line && x.line < y.end); d.eqs = d.eqs.filter((x) => !inside(x)); d.figs = d.figs.filter((x) => !inside(x)); d.blocks = d.blocks.filter((x) => x.type !== "translation"); }
  }
  if ([a, b].map((d) => (d.body.match(new RegExp(DOUBT.source, "gm")) || []).length).reduce((x, y) => x - y)) E("places to check");
  if (a.meta.date !== b.meta.date) E("date");
  const seq = (d, k) => d[k].map((x) => (k === "heads" ? x.level + (x.summary ? "s" : "") : k === "blocks" ? `${x.type} ${x.label}${x.type === "solution" ? x.title : ""}` : k === "eqs" ? x.labels.join() + " " + x.tex.replace(/\\(text|mathrm)\{[^{}]*\}/g, "").replace(/\s+/g, "") : x.src));
  for (const [k, word] of [["heads", "headings"], ["blocks", "blocks"], ["eqs", "$$ formulas"], ["figs", "figures"]]) {
    const x = seq(a, k), y = seq(b, k), i = x.findIndex((v, j) => v !== y[j]);
    if (x.length !== y.length) E(`${x.length} and ${y.length} ${word}`);
    else if (i >= 0) E(`${word.replace(/s$/, "")} ${i + 1} (line ${b[k][i].line})`);
  }
}

/* ---------- homework (guide/homework.md); docs: the lectures it may refer to ---------- */
const TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/;
function checkHomework(c, lectures) {
  const dir = path.join(c.dir, "homework"), pair = {};
  if (!fs.existsSync(dir)) return;
  for (const f of fs.readdirSync(dir)) if (/^\d\d\..*md$/.test(f) && !c.homework.some((h) => f.startsWith(path.basename(h.file, "json")))) err(path.join(dir, f), 0, "no .json of this number → npm run hw makes it");
  c.homework.forEach((h, i) => {
    if (h.n !== i + 1) err(h.file, 0, "a number is missing → 01, 02, … without a gap");
    if (!h.title || !h.url) err(h.file, 0, "title and url are needed");
    for (const k of ["due", "until", "opens"]) if (h[k] && !TIME.test(h[k])) err(h.file, 0, `${k} → YYYY-MM-DDTHH:MM, Korean time`);
    if (h.exam && Object.keys(h.files).length) err(h.file, 0, "an exam or quiz gets no answer here");
    for (const s of h.sheets || []) if (s.picture && !fs.existsSync(path.join(dir, s.picture))) err(h.file, 0, `${s.picture} does not exist → npm run hw -- ${c.term}/${c.id}`);
    for (const f of (h.mine || []).flatMap((x) => [x.file, x.view]).filter(Boolean)) {
      const at = path.join(dir, "mine", f);
      if (!fs.existsSync(at)) err(h.file, 0, `mine/${f} does not exist → npm run hw -- ${c.term}/${c.id}`);
      else if (fs.statSync(at).size > 25 * 1048576) err(at, 0, "over 25 MiB, the most Cloudflare takes → a smaller copy as \"view\"");
    }
    const has = c.languages.filter((l) => h.files[l]);
    if (has.length && has.length < c.languages.length) err(h.file, 0, "the answer is there in one language only → write both editions");
    for (const l of has) { const d = parse(h.files[l], { n: h.n, lang: l }); checkDoc(d, lectures[l] || [], "homework"); (pair[h.n] ||= []).push(d); for (const [k, v] of d.labels) if (!v.used && v.kind === "eq") err(d.file, v.line, `${k} is never referred to → \\eqref it in the text or remove the \\label`); }
    if (pair[h.n]?.length === 2) checkPair(...pair[h.n]);
  });
  const pics = path.join(dir, "figures");
  if (fs.existsSync(pics)) for (const f of fs.readdirSync(pics)) if (f.endsWith(".svg")) checkSvg(path.join(pics, f));
  else if (fs.statSync(path.join(pics, f)).size > 6e5) err(path.join(pics, f), 0, "over 600 kB → make it smaller");
}

/* ---------- the answers to a textbook (guide/textbook.md) ---------- */
function checkBook(b) {
  const file = path.join(b.dir, "index.json"), ix = readJson(file), P = problems(ix), by = {}, dir = path.join(b.dir, "answers");
  for (const k of ["pages", "sheet", "shift", "crop"]) if (ix.form?.[k] === undefined) err(file, 0, `form.${k} is missing → npm run book -- scan ${b.id}`);
  for (const q of P) if (!(q.p >= 1 && q.p <= ix.form.pages && q.y >= 0 && q.y < 1) || q.n.split(".")[0] !== q.ch) err(file, 0, `problem ${q.n} → n begins with its chapter, p is a page of the PDF, y a height between 0 and 1`);
  if (!["ko", "en"].includes(b.lang || "en")) err(path.join(b.dir, "book.json"), 0, 'lang → the language of the book, "ko" or "en"');
  if (!fs.existsSync(dir)) return;
  const good = new Set(ix.toc.flatMap((c) => ["ko", "en"].map((l) => path.basename(answerFile(b.dir, c.n, l)))));
  for (const f of fs.readdirSync(dir)) if (f.endsWith(".md") && !good.has(f)) err(path.join(dir, f), 0, "no such chapter in index.json → 01.ko.md, 01.en.md …");
  const A = readAnswers(b.dir, ix);
  for (const [l, docs] of Object.entries(A)) for (const d of docs) {
    checkDoc(d, docs, "answers");
    const order = P.filter((q) => q.ch === d.n).map((q) => q.n), got = answersOf(d).map((a) => a.n); let at = -1;
    for (const a of answersOf(d)) { const i = order.indexOf(a.n); if (i < 0) err(d.file, a.q.line, `${a.n} is not in chapter ${d.n} of index.json`); else if (i <= at) err(d.file, a.q.line, `${a.n} → the order of the book`); at = Math.max(at, i); }
    for (const [k, v] of d.labels) if (!v.used && v.kind === "eq") err(d.file, v.line, `${k} is never referred to → \\eqref it in the text or remove the \\label`);
    (by[d.n] ||= []).push(d);
  }
  for (const two of Object.values(by)) if (two.length === 2) checkPair(...two);
  const pics = path.join(dir, "figures");
  if (fs.existsSync(pics)) for (const f of fs.readdirSync(pics)) if (f.endsWith(".svg")) checkSvg(path.join(pics, f));
}

/* ---------- drawings ---------- */
function checkSvg(file) {
  const s = fs.readFileSync(file, "utf8"), E = (m) => err(file, 0, m);
  if (file.endsWith(".cut.svg")) { // cut out of a PDF: it keeps the original's lines and colours, so our rules for drawings do not hold
    if (!/<svg[^>]*viewBox="/.test(s)) E("no viewBox → npm run crop writes one");
    if (/<image\b/.test(s)) E("a picture inside: this page is not drawn in lines → cut it as .png instead");
    if (s.length > 400000) E(`${Math.round(s.length / 1000)} kB → a smaller box, or cut it as .png`);
    return;
  }
  const vb = /viewBox="0 0 (\d+) (\d+)"/.exec(s), want = path.basename(file) === "figure.svg" ? 240 : 440;
  if (!vb || +vb[1] !== want || (want === 240 && +vb[2] !== 160)) E(`viewBox → 0 0 ${want} ${want === 240 ? 160 : "height"}`);
  if (/\s(style|fill|stroke|stroke-width|font-family|id)="/.test(s) || /<style/.test(s)) E("colours and widths of its own → only classes: a b c cf k ck p dash (guide/figures.md)");
  const bad = [...s.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/)).find((c) => c && !CLASSES.has(c));
  if (bad) E(`unknown class "${bad}" (guide/figures.md)`);
  if (s.length > 60000) E(`${Math.round(s.length / 1000)} kB → fewer points`);
}

/** Both editions of one document must carry the same numbered bookmarks: the contents and the language switch hang on them */
function bookmarks(file, dir, p) {
  const both = ["ko", "en"].filter((l) => p[l] && fs.existsSync(path.join(dir, "pdf", p[l])));
  if (both.length < 2) return;
  const [ko, en] = both.map((l) => pdfNumbers(path.join(dir, "pdf", p[l])));
  if (!ko.length) return err(file, 0, `pdf/${p[both[0]]} has no numbered bookmarks → the contents and the language switch need them`);
  const miss = (a, b, which) => a.filter((n) => !b.includes(n)).slice(0, 5).map((n) => `${n} is only in ${which}`);
  const said = [...miss(ko, en, p[both[0]]), ...miss(en, ko, p[both[1]])];
  if (said.length) err(file, 0, `the two editions of "${p.id}" number their sections differently → ${said.join(", ")}`);
  else if (ko.join() !== en.join()) err(file, 0, `the two editions of "${p.id}" put their sections in a different order`);
}

/* ---------- the site ---------- */
let site;
try { site = loadSite(); } catch (e) { console.log(e.message); process.exit(1); }
const siteFile = path.join(ROOT, "site.json");
if (!site.name) err(siteFile, 0, "no name");
if (!/^https:\/\/[^/]+$/.test(site.origin)) err(siteFile, 0, 'origin → "https://<project>.pages.dev"');
for (const [k, v] of Object.entries(site.features || {})) if (!FEATURES.some((f) => f.id === k) || typeof v !== "boolean") err(siteFile, 0, `features.${k} → npm run features`);
for (const term of site.terms) {
  if (!/^\d{4}-[12SW]$/.test(term.id)) err(siteFile, 0, `term ${term.id} → 2027-1, 2027-S, 2027-2 or 2027-W`);
  for (const c of term.courses) {
    const cj = path.join(c.dir, "course.json");
    if (!wanted(cj)) continue;
    if (!/^[a-z0-9-]+$/.test(c.id) || ["en", "pdf", "problems", "hw"].includes(c.id)) err(siteFile, 0, `course id ${c.id} → lower case, digits, hyphens`);
    if (!c.name) err(cj, 0, "no name");
    if (c.languages.some((l) => !["ko", "en"].includes(l))) err(cj, 0, 'languages → ["ko"], ["en"] or ["ko", "en"]');
    if (!HUES.includes(c.hue)) err(cj, 0, `unknown color "${c.hue}" → ${HUES.join(", ")}`);
    if (!fs.existsSync(c.figureFile)) err(cj, 0, `no drawing "${c.figure}" → figure.svg in the course folder, or a name of engine/theme/figures`);
    else if (path.basename(c.figureFile) === "figure.svg") checkSvg(c.figureFile);
    if (c.coverFile && c.cover !== c.name) err(cj, 0, `cover.webp carries the name "${c.cover || ""}", the course is "${c.name}" → delete cover.webp and "cover" (the site then makes one itself), or render it again: engine/tools/cover/cover.mjs`);
    if (c.ready) continue;
    for (const p of readJson(cj).pdfs || []) {
      if (!p.id || !p.tab) err(cj, 0, "pdfs → { id, tab, ko and/or en }");
      for (const l of ["ko", "en"]) if (p[l] && !fs.existsSync(path.join(c.dir, "pdf", p[l]))) err(cj, 0, `pdf/${p[l]} does not exist`);
      bookmarks(cj, c.dir, p);
    }
    for (const set of SETS) {
      c[set].forEach((d, i) => {
        if (d.n !== i + 1) err(path.join(c.dir, set), 0, `${String(i + 1).padStart(2, "0")} is missing → number files 01, 02, … without a gap`);
        for (const l of c.languages) if (!d.files[l]) err(path.join(c.dir, set), 0, `${String(d.n).padStart(2, "0")}.${l}.md is missing → write both editions, or change "languages" in course.json`);
      });
      const by = {};
      for (const l of c.languages) {
        by[l] = c[set].filter((d) => d.files[l]).map((d) => parse(d.files[l], { n: d.n, lang: l }));
        by[l].forEach((d) => checkDoc(d, by[l], set));
      }
      if (set === "notes") checkHomework(c, by); // before the next step: a homework may be what refers to a label
      for (const l of c.languages) {
        by[l].forEach((d, i) => {
          if (i && d.meta.date && by[l][i - 1].meta.date > d.meta.date) err(d.file, 1, "date is before the one of the previous lecture");
          for (const [k, v] of d.labels) if (!v.used && !["example", "problem"].includes(v.kind)) err(d.file, v.line, `${k} is never referred to → ${v.kind === "eq" ? "\\eqref it in the text or remove the \\label" : `\\ref{${k}} in the text`}`);
        });
      }
      if (c.languages.length === 2) for (const a of by[c.languages[0]]) { const b = by[c.languages[1]].find((x) => x.n === a.n); if (b) checkPair(a, b); }
      const pics = path.join(c.dir, set, "figures");
      if (fs.existsSync(pics)) for (const f of fs.readdirSync(pics)) {
        if (f.endsWith(".svg")) checkSvg(path.join(pics, f));
        else if (/\.(png|jpe?g|webp)$/.test(f) && fs.statSync(path.join(pics, f)).size > 6e5) err(path.join(pics, f), 0, "over 600 kB → make it smaller");
      }
    }
  }
}
for (const c of site.terms.flatMap((t) => t.courses)) { // the books a course reads, each a place for everybody's own PDF
  const cj = path.join(c.dir, "course.json");
  if (wanted(cj)) for (const b of c.textbooks) if (!/^(?!my-)[a-z0-9][a-z0-9-]{0,39}$/.test(b.id || "") || !b.name) err(cj, 0, "textbooks → { id: a-z 0-9 -, not my-…; name: short; full: authors, title, edition }");
}
for (const b of site.books) { // books of the owner: a finished viewer in site/, or PDFs like a course's
  const bj = path.join(b.dir, "book.json");
  if (!wanted(bj)) continue;
  if (!b.name) err(bj, 0, "no name");
  if (b.course && !site.terms.some((t) => t.courses.some((c) => `${c.term}/${c.id}` === b.course))) err(bj, 0, `course "${b.course}" → <term>/<id> of a course of this site`);
  if (!fs.existsSync(b.figureFile)) err(bj, 0, `no drawing "${b.figure}" → figure.svg in the book folder, or a name of engine/theme/figures`);
  if (b.ready) continue;
  if (b.index) { checkBook(b); continue; }
  if (!b.pdfs.length) err(bj, 0, `neither index.json nor pdfs → npm run book -- scan ${b.id}, or PDFs of your own in pdf/`);
  for (const p of b.pdfs) {
    if (!p.id || !p.tab) err(bj, 0, "pdfs → { id, tab, ko and/or en }");
    for (const l of ["ko", "en"]) if (p[l] && !fs.existsSync(path.join(b.dir, "pdf", p[l]))) err(bj, 0, `pdf/${p[l]} does not exist`);
    bookmarks(bj, b.dir, p);
  }
}
try { // course material must stay out of the repository
  const list = execFileSync("git", ["-C", ROOT, "ls-files", "-co", "--exclude-standard"], { maxBuffer: 1e8, stdio: ["ignore", "pipe", "ignore"] }).toString().split("\n");
  for (const f of list) if (!/^courses\/[^/]+\/[^/]+\/homework\/mine\//.test(f) && /(^|\/)sources\/|(^|\/)homework\/files\/|(^|\/)\.env$|\.(pptx?|hwpx?|docx?|zip)$/i.test(f)) errs.push(`${f}  course material or a secret → keep it in sources/, never commit it`);
  for (const f of list) if (/\.pdf$/i.test(f) && !/^(courses\/[^/]+\/[^/]+|books\/[^/]+)\/(pdf|site)\/|\/homework\/mine\//.test(f)) errs.push(`${f}  a loose PDF → a textbook or handout belongs in sources/, a document of your own in pdf/ (guide/course.md)`);
} catch { /* not a git repository */ }

if (errs.length) {
  console.log(errs.slice(0, 40).join("\n"));
  if (errs.length > 40) console.log(`… and ${errs.length - 40} more`);
  console.log(`${errs.length} to fix`);
  process.exit(1);
}
if (!quiet) console.log(`ok, ${files} files`);
