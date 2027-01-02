// A textbook of the owner's with an index (books/<id>/index.json) and answers written by the owner (books/<id>/answers/):
// the viewer of engine/reader/ with "답 보기" beside every problem that has an answer. Nothing of the book itself goes onto
// the site: the reader opens a PDF of their own, and the index holds numbers, headings, pages and heights. For the owner alone.
import fs from "node:fs";
import path from "node:path";
import { LANGS, readJson } from "./config.mjs";
import { inside, parse, render, titleHtml } from "./md.mjs";

/** every problem of the index in order, with its chapter */
export const problems = (ix) => ix.toc.flatMap((c) => (c.probs || []).map((q) => ({ ...q, ch: c.n })));
const file = (ch, lang) => `${/^\d+$/.test(ch) ? ch.padStart(2, "0") : ch}.${lang}.md`;
export const answerFile = (dir, ch, lang) => path.join(dir, "answers", file(ch, lang));

/** the answers as they are written: { ko: [doc …], en: [doc …] }, doc.n is the chapter */
export function readAnswers(dir, ix) {
  return Object.fromEntries(LANGS.map((l) => [l, ix.toc.map((c) => answerFile(dir, c.n, l)).map((f, i) => (fs.existsSync(f) ? parse(f, { n: ix.toc[i].n, lang: l }) : null)).filter(Boolean)]));
}
/** the answers of one file: [{ n, title, q: block, parts: [[part, block] …] }]. Parts: a, b, … or all; note is the remark at the end */
export function answersOf(doc) {
  const out = [];
  for (const b of doc.blocks) {
    if (b.type === "problem") out.push({ n: b.label.replace(/^prob:/, ""), title: b.title, q: b, parts: [] });
    else if (b.type === "solution") out.at(-1)?.parts.push([b.title || "all", b]);
    else if (b.type === "remark") out.at(-1)?.parts.push(["note", b]);
  }
  return out;
}
/** where a problem stands in the PDF: [page, top, bottom, left, right] for each piece, in parts of the page. The same as area() in engine/reader/reader.js */
export function places(ix, q) {
  const f = ix.form, cut = (p) => (q.wide || !f.cut ? f.crop : f.cut[p & 1]);
  if (q.box) return q.box;
  const all = problems(ix), top = Math.min(...all.map((x) => x.y)) - .006;
  const stops = [...all, ...ix.toc.map((c) => ({ p: c.p, y: 0 })), ...(ix.extra || []).map((x) => ({ p: x.p, y: 0 })), { p: f.pages + 1, y: 0 }].sort((a, b) => a.p - b.p || a.y - b.y);
  const e = q.end || stops.find((x) => x.p > q.p || (x.p === q.p && x.y > q.y)), R = [[q.p, q.y, e.p === q.p ? e.y : 1, ...cut(q.p)]];
  for (let p = q.p + 1; p <= e.p; p++) { const y = p === e.p ? e.y : 1; if (y > top + .02) R.push([p, top, y, ...cut(p)]); }
  return R;
}

export function buildBook(kit, b) {
  const ix = readJson(path.join(b.dir, "index.json")), A = readAnswers(b.dir, ix), at = b.url.slice(1), ans = { ko: {}, en: {} }, titles = {}, names = {};
  for (const l of LANGS) for (const doc of A[l]) {
    if (l === "ko") names[doc.n] = doc.meta.title;
    for (const a of answersOf(doc)) {
      // a reference has no place to lead to here: the answer it names may be closed
      const html = (block) => render(doc, { docs: A[l], href: () => "", dir: path.join(b.dir, "answers"), tokens: inside(doc, block) }).html
        .replace(/<a class="xref" href="[^"]*">(.*?)<\/a>/g, '<span class="xref">$1</span>').replace(/(<img[^>]* src=")figures\//g, "$1ans/figures/");
      ans[l][a.n] = a.parts.map(([k]) => k);
      if (l === "ko" || !titles[a.n]) titles[a.n] = titleHtml(a.title);
      kit.write(`${at}ans/${l}/${a.n}.html`, [["q", a.q], ...a.parts].map(([k, x]) => `<div data-part="${k}">${html(x)}</div>\n`).join(""));
    }
  }
  const pics = path.join(b.dir, "answers/figures");
  if (fs.existsSync(pics)) kit.copy(pics, `${at}ans/figures`, (f) => !/\.(py|mjs)$/.test(f));
  const ko = (x) => ({ ...x, ko: x.ko || x.en, ...(x.subs && { subs: x.subs.map(ko) }) });
  const toc = ix.toc.map(({ found, ...c }) => ({ ...ko({ ...c, ko: c.ko || names[c.n] }), secs: (c.secs || []).map(ko) })), some = LANGS.filter((l) => Object.keys(ans[l]).length), f = ix.form;
  const B = { id: b.id, name: b.name, full: b.full, off: 0, shift: f.shift, pages: f.pages, sheet: f.sheet, crop: f.crop, cut: f.cut, start: toc[0]?.p || 1, bare: true, scan: f.text === false || undefined, account: kit.sync, lang: b.lang || "en",
    eds: [], extra: (ix.extra || []).map(ko), toc, ans: some.length ? ans : undefined, langs: some, titles, terms: [], wait: some.length ? "이 문제의 답은 아직 없습니다." : "답을 아직 만들지 않았습니다. Claude나 Codex에게 이 책의 답을 만들어 달라고 하세요." };
  kit.write(`${at}book.js`, `window.BOOK=${JSON.stringify(B).replace(/</g, "\\u003c")};\n`);
  kit.write(`${at}index.html`, kit.bookHtml.replaceAll("%NAME%", () => b.name.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)));
}
