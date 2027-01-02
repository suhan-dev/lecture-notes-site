// Finds the places in a textbook: chapters, sections, problems. Pages, heights and headings only, never the text of the book.
// engine/book.mjs writes them into books/<id>/index.json; a person or a model looks at the marks and corrects them there.
import fs from "node:fs";
import * as mupdf from "mupdf";

const most = (votes) => [...votes.entries()].sort((a, b) => b[1] - a[1])[0] || [null, 0];
const vote = (votes, k, n = 1) => votes.set(k, (votes.get(k) || 0) + n);
const round = (v, n = 4) => +v.toFixed(n);
export const openPdf = (file) => mupdf.Document.openDocument(fs.readFileSync(file), "application/pdf");

/** every line of the book: { p: page from 1, x, r, y, b: its box in parts of the page, text, size, bold } */
export function readLines(pdf, from = 1, to = pdf.countPages()) {
  const out = [];
  for (let p = from; p <= to; p++) {
    const page = pdf.loadPage(p - 1), [x0, y0, x1, y1] = page.getBounds(), W = x1 - x0, H = y1 - y0, L = [];
    let l = null, last = null, sizes = null, bold = 0;
    page.toStructuredText("preserve-whitespace").walk({
      beginLine() { l = { p, x: 1, r: 0, y: 1, b: 0, text: "" }; last = null; sizes = new Map(); bold = 0; },
      onChar(c, origin, font, size, q) {
        if (!c.trim()) { if (l.text && !l.text.endsWith(" ")) l.text += " "; return; }
        if (last !== null && q[0] - last > size * .2 && !l.text.endsWith(" ")) l.text += " ";
        l.text += c; last = q[2];
        l.x = Math.min(l.x, (q[0] - x0) / W); l.r = Math.max(l.r, (q[2] - x0) / W); l.y = Math.min(l.y, (q[1] - y0) / H); l.b = Math.max(l.b, (q[5] - y0) / H);
        vote(sizes, Math.round(size * 2) / 2); if (font.isBold() || /bold|black|heavy|demi/i.test(font.getName())) bold++;
      },
      endLine() { l.text = l.text.replace(/\s+/g, " ").trim(); if (!l.text) return; l.size = most(sizes)[0]; l.bold = bold > l.text.replace(/ /g, "").length * .6; L.push(l); },
    });
    // a number that stands apart from its words ("3." and the text in a hanging indent) is one line with them
    L.sort((a, b) => a.y - b.y || a.x - b.x);
    for (const a of L) {
      if (a.gone || !/^[\[(]?(?:problem|exercise|문제)?\s*[A-Z]?\d{1,3}(?:[.\-–]\d{1,3})?[.):\]]?\*{0,3}$/i.test(a.text)) continue;
      const n = L.find((b) => b !== a && !b.gone && b.x > a.r - .01 && b.x - a.r < .08 && Math.abs((b.y + b.b) / 2 - (a.y + a.b) / 2) < .008);
      if (n) Object.assign(a, { text: `${a.text} ${n.text}`, r: n.r, b: Math.max(a.b, n.b), y: Math.min(a.y, n.y), size: n.size, tag: a.bold, bold: a.bold && n.bold }), n.gone = true;
    }
    out.push(...L.filter((x) => !x.gone));
  }
  return out;
}

/** the sheet, the printed page numbers and how wide the text is */
export function shape(pdf, lines) {
  const N = pdf.countPages(), [x0, y0, x1, y1] = pdf.loadPage(Math.floor(N / 2)).getBounds(), votes = new Map(), sizes = new Map(), edge = { 0: [], 1: [] };
  for (const l of lines) {
    const m = /^(\d{1,4})(?:\s|$)|(?:^|\s)(\d{1,4})$/.exec(l.text);
    if (m && (l.y < .11 || l.y > .89)) vote(votes, l.p - (m[1] ?? m[2]));
    if (l.y > .1 && l.y < .9) { vote(sizes, l.size, l.text.length); if (l.text.length > 25 && l.r <= 1 && l.x >= 0) edge[l.p % 2].push(l); }
  }
  const [shift, n] = most(votes), body = most(sizes)[0] || 10;
  // the text block of left and of right pages: where most full lines begin and end
  const at = (list, k, want) => { const v = new Map(); for (const l of list) if (l.size >= body - 1) vote(v, Math.round(l[k] * 200) / 200); const good = [...v.entries()].filter(([, c]) => c >= list.length * .015).map(([x]) => x); return good.length ? Math[want](...good) : null; };
  const side = (i) => { const a = at(edge[i], "x", "min"), b = at(edge[i], "r", "max"); return a !== null && b - a > .35 ? [round(Math.max(0, a - .02), 3), round(Math.min(1, b + .02), 3)] : null; };
  const even = side(0), odd = side(1), all = even && odd ? [Math.min(even[0], odd[0]), Math.max(even[1], odd[1])] : even || odd || [0, 1];
  let cut = null;
  if (even && odd && Math.abs(even[0] - odd[0]) > .03) { const w = Math.max(even[1] - even[0], odd[1] - odd[0]); cut = [even, odd].map(([a]) => [round(a, 3), round(Math.min(1, a + w), 3)]); }
  return { pages: N, sheet: [Math.round(x1 - x0), Math.round(y1 - y0)], shift: n >= Math.max(5, N * .2) ? shift : 0, sure: n >= Math.max(5, N * .2), body, crop: all.map((v) => round(v, 3)), ...(cut && { cut }), text: lines.length > N * 5 };
}

/* ---------- contents ---------- */
const NUM = /^\s*(?:(?:chapter|ch\.|section|part|lecture|unit|제)\s*)?(\d{1,2}(?:\.\d{1,3})*|[A-Z](?:\.\d{1,3})+)(?:\s*(?:장|절|부|강))?(?:\s*[.:)–—-]\s*|\s+)(\S[\s\S]*)$/i;
const PROBLEMS = /^(?:\d{1,2}(?:\.\d{1,2})*\.?\s+)?(?:(?:additional|general|review|end-of-chapter|chapter|homework|supplementary|selected|further|more|design)\s+)*(?:problems?|exercises?|questions?(?:\s+and\s+(?:problems|exercises))?|problem\s+set|연습\s*문제|문제|익힘\s*문제)(?:\s+(?:and|for|to|in|on)\b.{0,40}|\s+\d{1,2}|\s*[:.])?$/i;
const clean = (s) => String(s || "").replace(/[\0-\x1f\u00ad]+/g, " ").replace(/\s+/g, " ").trim();

function outline(pdf) {
  const H = [];
  (function walk(items, lv) {
    for (const it of items || []) {
      let to = null; try { to = pdf.resolveLinkDestination(it.uri); } catch { /* a bookmark without a place */ }
      const page = it.page ?? to?.page, title = clean(it.title);
      if (page >= 0 && title) { const m = NUM.exec(title), h = pdf.loadPage(page).getBounds(), y = Number.isFinite(to?.y) ? to.y / (h[3] - h[1]) : 0; H.push({ n: m ? m[1] : "", t: m ? m[2] : title, p: page + 1, y: y < .09 || y > .97 ? 0 : round(y), lv }); }
      walk(it.down, lv + 1);
    }
  })(pdf.loadOutline(), 0);
  return H;
}
/** from the bookmarks: the level on which 1, 2, 3 … stand are the chapters, what hangs under them the sections */
function fromOutline(pdf) {
  const H = outline(pdf); let best = null;
  for (let lv = 0; lv < 4; lv++) {
    const at = H.map((h, i) => ({ ...h, i })).filter((h) => h.lv === lv);
    let k = 0; const C = at.filter((h) => +h.n === k + 1 && ++k);
    if (C.length >= 2 && (!best || C.length > best.C.length)) best = { lv, C };
  }
  if (!best) { // no numbers: the entries of the first level that hold something, apart from preface and index
    const lv = H.filter((h) => h.lv === 0).length > 2 ? 0 : 1, C = H.map((h, i) => ({ ...h, i })).filter((h) => h.lv === lv && H[h.i + 1]?.lv > lv && !/^(contents|preface|index|appendi|bibliograph|references|front|cover)/i.test(h.t));
    if (C.length < 3) return null;
    best = { lv, C: C.map((c, k) => ({ ...c, n: String(k + 1) })) };
  }
  return best.C.map((c, k) => {
    // sections may hang under their chapter or stand beside it, in one flat list
    const own = (h) => h.lv > best.lv || h.n.startsWith(`${c.n}.`), end = best.C[k + 1]?.i ?? H.findIndex((h, i) => i > c.i && !own(h)), deep = (h) => (h.lv > best.lv ? h.lv - best.lv : h.n.split(".").length - 1), kids = H.slice(c.i + 1, end < 0 ? undefined : end).filter(own);
    const secs = []; for (const h of kids) { if (PROBLEMS.test(h.t)) continue; if (deep(h) === 1) secs.push({ h, subs: [] }); else if (deep(h) === 2 && secs.length) secs.at(-1).subs.push(h); }
    const S = (h, id) => ({ id, n: h.n, en: h.t, p: h.p, y: h.y }); let j = 0;
    return { n: c.n, en: c.t, p: c.p, stop: end >= 0 && H[end] ? H[end].p : null, secs: secs.map(({ h, subs }) => ({ ...S(h, h.n || `${c.n}-${++j}`), ...(subs.length && { subs: subs.map((u) => S(u, u.n || `${c.n}-${++j}`)) }) })) };
  });
}
/** from the printed contents in the front of the book: lines that end with a page number */
const ROW = /^(?:(?:chapter|제)\s*)?(\d{1,2}(?:\.\d{1,2}){0,2})\.?(?:\s*장)?\s+(\S.*?)[\s.·…]*\s(\d{1,4})$/i;
function fromPrint(lines, form) {
  const R = []; let end = 0;
  for (let p = 1; p <= Math.min(45, form.pages); p++) {
    const H = lines.filter((l) => l.p === p).map((l) => ROW.exec(l.text)).filter((m) => m && /[A-Za-z가-힣]{2}/.test(m[2])).map((m) => ({ n: m[1], t: m[2].replace(/[\s.·…]+$/, ""), q: +m[3] }));
    if (H.length >= (end ? 3 : 4)) { R.push(...H); end = p; } else if (end && p > end + 1) break;
  }
  const C = []; let q = 0;
  for (const r of R) { // page numbers only grow
    if (r.q < q || r.q > form.pages) continue;
    if (!r.n.includes(".")) { if (+r.n !== C.length + 1) continue; C.push({ n: r.n, en: r.t, p: r.q + form.shift, secs: [] }); }
    else if (C.length && r.n.split(".")[0] === C.at(-1).n) { const x = { id: r.n, n: r.n, en: r.t, p: r.q + form.shift, y: 0 }; if (r.n.split(".").length === 2) C.at(-1).secs.push(x); else (C.at(-1).secs.at(-1) && ((C.at(-1).secs.at(-1).subs ??= []).push(x))); }
    else continue;
    q = r.q;
  }
  return C.length >= 2 ? C : null;
}
/** from the pages: "Chapter 3" or a lone 3 in large type at the top of a page */
function fromPages(lines, form) {
  const C = []; let skip = 0;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i], m = /^(?:(?:chapter|제)\s*)(\d{1,2})(?:\s*장)?\b[\s.:–—-]*(.*)$/i.exec(l.text) || (l.size > form.body * 1.5 && l.y < .4 && /^(\d{1,2})()$/.exec(l.text));
    if (!m || +m[1] !== C.length + 1 || l.y > .5 || l.p <= skip || l.size < form.body * 1.05) continue;
    const t = m[2] || lines.slice(i + 1, i + 6).filter((x) => x.p === l.p && x.size > form.body * 1.2).map((x) => x.text).join(" ");
    C.push({ n: m[1], en: clean(t) || `Chapter ${m[1]}`, p: l.p, secs: [] }); skip = l.p;
  }
  return C.length >= 2 ? C : null;
}

/** sections of a chapter whose numbers stand in the headings of its pages: 2.1, 2.2 … in larger or bold type */
function sections(c, L, form, end) {
  const S = [];
  for (const [i, l] of L.entries()) {
    if (end && (l.p > end.p || (l.p === end.p && l.y > end.y))) break;
    const m = /^(\d{1,2})\.(\d{1,2})(?:\.(\d{1,2}))?\.?\s+(\S.{1,90})$/.exec(l.text);
    if (!m || m[1] !== c.n || l.y < .06 || !(l.bold || l.size > form.body * 1.08) || !/[A-Za-z가-힣]{3}/.test(m[4])) continue;
    const next = L[i + 1], t = next && next.p === l.p && next.y - l.b < .012 && next.size === l.size && next.bold === l.bold && !/^\d/.test(next.text) ? `${m[4]} ${next.text}` : m[4], x = { id: m[3] ? `${m[1]}.${m[2]}.${m[3]}` : `${m[1]}.${m[2]}`, n: "", en: clean(t), p: l.p, y: round(l.y) }; x.n = x.id;
    if (!m[3]) { if (+m[2] === S.length + 1) S.push(x); } else if (S.length && +m[2] === S.length && +m[3] === (S.at(-1).subs?.length || 0) + 1) (S.at(-1).subs ??= []).push(x);
  }
  return S.length > 1 ? S : [];
}

/* ---------- problems ---------- */
const WORD = "(?:problem|exercise|question|prob\\.|문제|연습문제|예제)";
const STYLES = { // what stands before a problem
  word2: new RegExp(`^${WORD}\\s*(\\d{1,2})\\s*[.\\-–]\\s*(\\d{1,3})(?!\\d)`, "i"), word1: new RegExp(`^(?:problem|exercise|문제)\\s*(\\d{1,3})(?![\\d.])`, "i"),
  two: /^\*{0,2}[\[(]?(\d{1,2})\s?[.\-–]\s?(\d{1,3})[.):\]]{0,2}\*{0,3}(?=\s|$)/, one: /^\*{0,2}[\[(]?(\d{1,3})(?:[.):\]]{1,2}|(?=\s+[A-Z(가-힣]))\*{0,3}(?=\s|$)/,
};
// k, k+1, k+2 … in reading order from a place on. One or two numbers may be missing; the next one stands at most three pages on
function chain(list, from) {
  let best = [];
  for (let s = 0; s < list.length && s < 40; s++) {
    if (list[s].k > 2 || (from && list[s].l.p > from.p + 1)) continue;
    const run = [list[s]];
    for (let i = s + 1; i < list.length; i++) {
      const d = list[i].k - run.at(-1).k; if (list[i].l.p - run.at(-1).l.p > 3) break;
      if (d === 1 || (d > 1 && d <= 3 && !list.slice(i + 1, i + 40).some((x) => x.k > run.at(-1).k && x.k < list[i].k && x.l.p - run.at(-1).l.p <= 3))) run.push(list[i]);
    }
    if (run.length > best.length + (best[0]?.k === 1 ? 2 : 0)) best = run;
  }
  return best;
}
function collect(L, from, to, style, chapter, form) {
  const left = (l) => l.x - (form.cut ? form.cut[l.p & 1][0] : 0); // left and right pages have other margins
  const M = L.filter((l) => l.y > .04 && l.y < .965 && (!from || l.p > from.p || (l.p === from.p && l.y > from.y)) && (!to || l.p < to.p || (l.p === to.p && l.y < to.y)))
    .map((l) => { const m = STYLES[style].exec(l.text), two = /2$|^two$/.test(style); return !m || (two && m[1] !== chapter) ? null : { l, k: +(two ? m[2] : m[1]) }; }).filter((x) => x && x.k > 0 && x.k < 400);
  if (!M.length) return [];
  // the numbers of one list stand on one left edge: one for each column
  const edges = new Map(), at = (x) => Math.round(left(x.l) * 50); for (const x of M) vote(edges, at(x));
  const near = (x) => [-1, 0, 1].reduce((n, d) => n + (edges.get(at(x) + d) || 0), 0), all = Math.max(...M.map(near)), good = M.filter((x) => near(x) >= all * .3);
  const right = good.filter((x) => x.l.x >= .45), cols = right.length >= 3 && right.length > (good.length - right.length) * .25, col = (x) => (cols && x.l.x >= .45 ? 1 : 0);
  const run = chain(good.sort((a, b) => a.l.p - b.l.p || col(a) - col(b) || a.l.y - b.l.y), from);
  return Object.assign(run, { cols: cols && run.some((x) => col(x)), style, from });
}
function problemsOf(c, L, form) {
  let heads = L.filter((l) => PROBLEMS.test(l.text) && l.text.length < 70 && l.y > .03 && (l.bold || l.size > form.body * 1.04 || l.text === l.text.toUpperCase() || l.r - l.x < .3));
  const repeated = (h) => h.y < .1 && heads.filter((g) => Math.abs(g.y - h.y) < .006 && g.text === h.text).length > 1; // running heads
  if (heads.some((h) => !repeated(h))) heads = heads.filter((h) => !repeated(h)); else heads = heads.slice(0, 1);
  const segs = []; let named = []; // "Problem 2.5" may stand anywhere in the chapter
  for (const s of ["word2", "word1"]) { const r = collect(L, null, null, s, c.n, form); if (r.length > named.length) named = r; }
  for (const h of heads) {
    const last = segs.at(-1)?.at(-1).l; if (last && (last.p > h.p || (last.p === h.p && last.y > h.y))) continue;
    const next = h.p <= c.p + 1 ? heads.find((g) => g.p > c.p + 1) : null, r = ["two", "one", "word2", "word1"].map((s) => collect(L, h, next, s, c.n, form)).sort((a, b) => b.length - a.length)[0];
    if (r.length >= 2 || (r.length === 1 && h === heads.at(-1))) { if (segs.at(-1)?.from.p <= c.p + 1 && h.p > c.p + 1) segs.pop(); segs.push(r); }
  }
  const len = (r) => r.length, sum = segs.reduce((n, r) => n + r.length, 0);
  if (named.length >= 3 && named.length >= sum * .6) return finish(c, [named], L, form);
  if (!segs.length) return named.length >= 2 ? finish(c, [named], L, form) : { probs: [], head: heads.at(-1) || null };
  // one list a section, each from 1 on: numbered by the section. Otherwise the problems, not the questions, and the longest
  const secOf = (r) => c.secs.flatMap((s) => [s, ...(s.subs || [])]).filter((s) => s.n && /\./.test(s.n) && (s.p < r.from.p || (s.p === r.from.p && s.y <= r.from.y))).at(-1)?.n;
  const ones = segs.filter((r) => /1$|^one$/.test(r.style)), twos = segs.filter((r) => !ones.includes(r));
  if (ones.length >= 2 && new Set(ones.map(secOf)).size === ones.length && ones.every(secOf)) return finish(c, ones, L, form, secOf);
  if (twos.length && twos.reduce((n, r) => n + r.length, 0) >= Math.max(0, ...ones.map(len))) return finish(c, [Object.assign(twos.flat().filter((x, i, a) => !i || x.k > a[i - 1].k), { style: twos[0].style, from: twos[0].from, cols: twos.some((r) => r.cols) })], L, form);
  const rank = (r) => len(r) + (/problem|exercise|문제/i.test(r.from.text) ? 1000 : 0) + (r.from.p > c.p + 1 ? 500 : 0) + (r.from.p - c.p) / 10, best = [...ones].sort((a, b) => rank(b) - rank(a))[0];
  return { ...finish(c, [best], L, form), other: ones.filter((r) => r !== best).map((r) => `${r.from.text} on page ${r.from.p} (${r.length})`) };
}
function finish(c, runs, L, form, secOf) {
  const probs = [], miss = [];
  for (const run of runs) {
    const pre = secOf ? secOf(run) : c.n, P = run.map(({ l, k }) => ({ n: `${pre}.${k}`, p: l.p, y: round(l.y), ...(run.cols && { col: l.x >= .45 ? 1 : 0 }) }));
    // where the last one ends: at the next heading, else at the end of the chapter
    const last = run.at(-1).l, after = L.filter((l) => (l.p > last.p || (l.p === last.p && l.y > last.y + .01)) && l.y > .06 && l.y < .93);
    const stop = after.find((l) => l.text.length < 60 && !/^[\d(•]/.test(l.text) && /[A-Za-z가-힣]{4}/.test(l.text) && (l.size > form.body * 1.12 || (l.bold && l.text === l.text.toUpperCase()) || /^(general\s+)?(references?|further reading|suggested reading|bibliography|solutions?|answers?|참고\s*문헌)$/i.test(l.text)));
    if (stop && !run.cols) P.at(-1).end = { p: stop.p, y: round(stop.y) };
    if (run.cols) boxes(P, L, form, stop);
    for (const x of P) delete x.col;
    const ks = run.map((x) => x.k); for (let k = 1; k < ks.at(-1); k++) if (!ks.includes(k)) miss.push(`${pre}.${k}`);
    probs.push(...P);
  }
  return { probs, head: runs[0].from, style: runs[0].style, cols: runs.some((r) => r.cols), miss };
}
/** problems in two columns: each gets its own boxes [page, top, bottom, left, right], because it goes on in the next column */
function boxes(P, L, form, stop) {
  const pages = [...new Set(P.map((x) => x.p))], [a, b] = form.crop, span = {};
  for (const p of pages) { const T = L.filter((l) => l.p === p && l.y > .05 && l.y < .95); const r = T.filter((l) => l.x >= .45).map((l) => l.x).sort((u, v) => u - v), mid = r.length ? r[Math.floor(r.length * .1)] - .008 : .5; span[p] = { mid: round(mid, 3), low: round(Math.min(1, Math.max(...T.map((l) => l.b)) + .006)), top: Math.min(...P.filter((x) => x.p === p).map((x) => x.y)) }; }
  P.forEach((x, i) => {
    const to = P[i + 1] || (stop && { p: stop.p, y: stop.y, col: stop.x >= .45 ? 1 : 0 }), B = []; let { p, col } = x, y = x.y;
    for (let g = 0; g < 4; g++) {
      const s = span[p] || { mid: .5, low: .94, top: .08 }, side = col ? [s.mid, b] : [a, s.mid], here = to && to.p === p && to.col === col;
      B.push([p, round(y), here ? to.y : s.low, ...side]);
      if (here || !to) break;
      if (col) { p++; col = 0; } else col = 1;
      y = (span[p] || s).top; if (to.p < p || (to.p === p && to.col < col)) break;
      if (to.p === p && to.col === col && to.y <= y + .012) break; // nothing of it stands there
    }
    x.box = B;
  });
}

/** → { form, toc, notes }: toc in the form of books/<id>/index.json, notes say what is not sure */
export function scanBook(file) {
  const pdf = openPdf(file), lines = readLines(pdf), form = shape(pdf, lines), notes = [];
  if (!form.text) notes.push("this PDF holds no text (a scan): chapters and problems cannot be found, write index.json by hand from pictures of the pages");
  if (form.text && !form.sure) notes.push("no printed page numbers found: shift is 0, correct it (PDF page minus printed page)");
  const way = [["bookmarks", () => fromOutline(pdf)], ["printed contents", () => fromPrint(lines, form)], ["headings of the pages", () => fromPages(lines, form)]].map(([k, f]) => [k, form.text || k === "bookmarks" ? f() : null]).find(([, t]) => t);
  let toc = way?.[1] || [];
  if (way) notes.push(`chapters from the ${way[0]}`); else { toc = [{ n: "1", en: "Whole book", p: 1, secs: [] }]; if (form.text) notes.push("no chapters found: write them into index.json, then run scan again with --keep"); }
  return { form, toc: findProblems(toc, lines, form), notes };
}
/** problems of chapters that are known already (--keep) */
export function findProblems(toc, all, form) {
  // lines that stand at one height on many pages are running heads
  const key = (l) => `${Math.round(l.y * 250)}|${l.text.replace(/^\d+\s+|\s+\d+$/g, "")}`, seen = new Map(); for (const l of all) if (l.y < .1 || l.y > .9) vote(seen, key(l));
  const lines = all.filter((l) => !(seen.get(key(l)) >= 3));
  toc.forEach((c, i) => {
    const stop = c.stop ?? toc[i + 1]?.p ?? form.pages + 1, L = lines.filter((l) => l.p >= c.p && l.p < Math.max(stop, c.p + 1)), r = problemsOf(c, L, form);
    if (!c.secs?.length || c.secs.every((x) => !x.y)) { const S = sections(c, L, form, r.head); if (S.length >= (c.secs?.length || 1)) c.secs = S; }
    c.probs = r.probs; delete c.stop;
    c.found = { at: r.head?.p ?? null, style: r.style, cols: !!r.cols, miss: r.miss || [], other: r.other || [] };
  });
  return toc;
}
