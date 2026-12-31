// What a PDF holds: pages, date, bookmarks, lines of text with their places. For the question window and for copying (theme/pages.js).
// A place is a number: 12.25 = a quarter down the 13th page.
import fs from "node:fs";
import * as mupdf from "mupdf";
import { onlyGood, withMarkdown, withSource } from "./tex.mjs";

const open = (file) => mupdf.Document.openDocument(fs.readFileSync(file), "application/pdf");
function madeOn(pdf) { // D:20261231073000+09'00'
  const m = /D:(\d{4})(\d\d)(\d\d)(\d\d)?(\d\d)?(\d\d)?(?:([+-])(\d\d)'?(\d\d)?|Z)?/.exec(pdf.getMetaData("info:ModDate") || pdf.getMetaData("info:CreationDate") || "");
  return m && new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4] || "00"}:${m[5] || "00"}:${m[6] || "00"}${m[7] ? `${m[7]}${m[8]}:${m[9] || "00"}` : "Z"}`);
}
export function pageInfo(file) { const pdf = open(file); return { pages: pdf.countPages(), date: madeOn(pdf) }; }

/** The numbers of the bookmarks, in order: "1", "1.1", "2" … The contents and the language switch hang on them, so
    both editions of a document must carry the same ones (engine/check.mjs). Reads the outline alone, not the pages. */
export function pdfNumbers(file) {
  const out = [];
  (function walk(items) {
    for (const it of items || []) {
      const m = /^((?:\d+|[A-Z])(?:\.\d+)*)\.?\s+/.exec(String(it.title || "").replace(/\s+/g, " ").trim());
      if (m && /\d/.test(m[1])) out.push(m[1]);
      walk(it.down);
    }
  })(open(file).loadOutline());
  return out;
}

/** → { pages, heads: [{ num, title, level, pos }], lines: [{ pos, end, x, right, text }] } */
export function readPdf(file) {
  const pdf = open(file), pages = pdf.countPages(), heads = [], lines = [], heights = [];
  for (let n = 0; n < pages; n++) {
    const page = pdf.loadPage(n), [x0, y0, x1, y1] = page.getBounds(), H = y1 - y0;
    heights.push(H);
    let line = null, last = null;
    page.toStructuredText("preserve-whitespace").walk({
      beginLine(b) { line = { pos: n + (b[1] - y0) / H, end: n + (b[3] - y0) / H, x: (b[0] - x0) / (x1 - x0), right: (b[2] - x0) / (x1 - x0), text: "" }; last = null; },
      onChar(c, origin, font, size, q) {
        // TeX leaves no spaces in the file: a gap is one
        if (last !== null && q[0] - last > size * .13 && !/\s$/.test(line.text) && c !== " ") line.text += " ";
        line.text += c; last = q[2];
      },
      endLine() { line.text = line.text.replace(/\s+/g, " ").trim(); if (line.text) lines.push(line); },
    });
  }
  // the same line at the same height of many pages: running heads and page numbers
  const key = (l) => `${Math.round((l.pos % 1) * 200)}|${l.text.replace(/\d+/g, "#")}`, seen = new Map();
  for (const l of lines) seen.set(key(l), (seen.get(key(l)) || 0) + 1);
  const many = Math.max(4, pages * .15), body = lines.filter((l) => ((l.pos % 1) > .1 && (l.pos % 1) < .9) || (seen.get(key(l)) < many && !/^\W*\d+\W*$/.test(l.text)));
  (function walk(items, level) {
    for (const it of items || []) {
      const title = String(it.title || "").replace(/\s+/g, " ").trim(), m = /^((?:\d+|[A-Z])(?:\.\d+)*)\.?\s+(.*)$/.exec(title);
      let to = null; try { to = pdf.resolveLinkDestination(it.uri); } catch { /* a bookmark without a place */ }
      const page = to ? to.chapter ? it.page : to.page : it.page;
      if (page >= 0) heads.push({ num: m && (/\d/.test(m[1])) ? m[1] : "", title: m && /\d/.test(m[1]) ? m[2] : title, level, pos: page + Math.min(Math.max((to?.y || 0) / heights[page], 0), .999) });
      walk(it.down, level + 1);
    }
  })(pdf.loadOutline(), 1);
  return { pages, heads: heads.sort((a, b) => a.pos - b.pos), lines: body };
}

const LABEL = /^(예|정의|정리|명제|보조정리|따름정리|예제|문제|연습문제|그림|표|공준|Definition|Theorem|Proposition|Lemma|Corollary|Example|Problem|Exercise|Figure|Table|Postulate)\s?(\d+(?:\.\d+)*)/;
/** One bookmark, one section; with the LaTeX source its words and formulas. → what sourceText() of md.mjs gives for a lecture, with places instead of anchors */
export function pdfText(file, tex = "", macros = null) {
  const { pages, heads, lines } = readPdf(file), refs = {}, ids = new Set();
  const cut = heads.length ? heads : Array.from({ length: pages }, (_, i) => ({ num: "", title: `${i + 1}`, level: 1, pos: i }));
  if (cut[0].pos > .02) cut.unshift({ num: "", title: "", level: 1, pos: 0 });
  const sections = cut.map((h, i) => {
    let id = h.num ? "s" + h.num : `x${i}`; while (ids.has(id)) id += "_"; ids.add(id);
    if (h.num) refs[h.num] ??= h.pos;
    const to = cut[i + 1]?.pos ?? pages, own = lines.filter((l) => l.pos >= h.pos - .004 && l.pos < to - .004), labels = [], eqs = [];
    for (const l of own) {
      const a = LABEL.exec(l.text), e = l.right > .6 && /^\((\d+(?:\.\d+)*[a-z]?)\)$/.exec(l.text.split(" ").at(-1));
      if (a) { refs[`${a[1]} ${a[2]}`] ??= l.pos; labels.push([a[1], a[2]]); }
      if (e) { refs[e[0]] ??= l.pos; eqs.push(e[1]); }
    }
    const up = cut.slice(0, i).findLastIndex((x) => x.level < h.level); // "2.3" leans on the opening of "2"
    return { id, num: h.num, title: h.title, pos: +h.pos.toFixed(4), uses: up < 0 ? [] : [up], numbers: [...new Set([...labels.map((x) => x[1]), ...eqs])], labels, eqs, text: own.map((l) => l.text).join("\n") };
  });
  for (const k in refs) refs[k] = +refs[k].toFixed(4);
  const doc = tex ? (/\\(?:sub)*section\b|\\begin\{document\}/.test(tex) ? withSource : withMarkdown)({ pages, sections, refs }, tex, macros || undefined) : { pages, sections, refs };
  doc.broken = onlyGood(doc); // a formula the typesetter cannot read is left as text
  for (const s of doc.sections) delete s.labels, delete s.eqs;
  return doc;
}
