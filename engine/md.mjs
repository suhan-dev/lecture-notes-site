// One notes file → parsed document → HTML. Markdown (markdown-it) + KaTeX, with blocks, numbers and references.
// The format is described in guide/notes.md; check.mjs enforces it.
import fs from "node:fs";
import path from "node:path";
import MarkdownIt from "markdown-it";
import katex from "katex";
import { DOUBT } from "./config.mjs";

export const BLOCKS = {
  definition: ["정의", "Definition"], theorem: ["정리", "Theorem"], proof: ["증명", "Proof"],
  example: ["예제", "Example"], problem: ["문제", "Problem"], translation: ["번역", "Translation"], solution: ["풀이", "Solution"], remark: ["참고", "Remark"], caution: ["주의", "Caution"],
};
export const NUMBERED = new Set(["definition", "theorem", "example", "problem"]);
export const FIGURE_WORD = ["그림", "Figure"];
export const SUMMARY = { ko: "요약", en: "Summary" };
export const MACROS = {
  "\\ket": "\\left|#1\\right\\rangle", "\\bra": "\\left\\langle#1\\right|", "\\braket": "\\left\\langle#1\\middle|#2\\right\\rangle",
  "\\ev": "\\left\\langle#1\\right\\rangle", "\\mel": "\\left\\langle#1\\middle|#2\\middle|#3\\right\\rangle",
  "\\comm": "\\left[#1,#2\\right]", "\\acomm": "\\left\\{#1,#2\\right\\}", "\\tr": "\\operatorname{tr}", "\\dd": "\\mathrm{d}",
  "\\dv": "\\frac{\\mathrm{d}#1}{\\mathrm{d}#2}", "\\pdv": "\\frac{\\partial#1}{\\partial#2}", "\\vb": "\\mathbf{#1}", "\\vu": "\\hat{\\mathbf{#1}}",
  "\\abs": "\\left|#1\\right|", "\\norm": "\\left\\|#1\\right\\|", "\\unit": "\\,\\mathrm{#1}", "\\R": "\\mathbb{R}", "\\C": "\\mathbb{C}",
};
const LABEL = /\\label\{([^{}]*)\}/g;
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export const anchor = (label) => label.replace(/:/g, "-");

export function tex(src, display, onError) {
  try {
    return katex.renderToString(src, { displayMode: display, throwOnError: true, strict: "ignore", macros: { ...MACROS } });
  } catch (e) {
    if (onError) onError(String(e.message).replace(/^KaTeX parse error: /, "").slice(0, 140));
    return `<code class="bad">${esc(src)}</code>`;
  }
}

/* ---------- markdown-it rules ---------- */
function mathInline(state, silent) {
  const s = state.src, a = state.pos;
  if (s[a] !== "$" || s[a + 1] === "$" || /\s/.test(s[a + 1] || " ")) return false;
  let b = a + 1;
  while ((b = s.indexOf("$", b)) !== -1 && s[b - 1] === "\\") b++;
  if (b === -1 || b === a + 1 || /\s/.test(s[b - 1]) || /\d/.test(s[b + 1] || "")) return false;
  if (!silent) state.push("math_inline", "", 0).content = s.slice(a + 1, b);
  state.pos = b + 1;
  return true;
}
function refInline(state, silent) {
  const m = /^\\(eqref|ref)\{([^{}]+)\}/.exec(state.src.slice(state.pos, state.pos + 80));
  if (!m) return false;
  if (!silent) state.push("ref", "", 0).meta = { kind: m[1], key: m[2].trim() };
  state.pos += m[0].length;
  return true;
}
const lineAt = (state, l) => state.src.slice(state.bMarks[l] + state.tShift[l], state.eMarks[l]);
function mathBlock(state, start, end, silent) {
  const first = lineAt(state, start);
  if (!first.startsWith("$$")) return false;
  if (silent) return true;
  let l = start, body = first.slice(2);
  if (body.trimEnd().endsWith("$$") && body.trim().length > 2) body = body.trimEnd().slice(0, -2);
  else {
    const lines = [body];
    let closed = false;
    while (++l < end) {
      const t = lineAt(state, l);
      if (t.trimEnd().endsWith("$$")) { lines.push(t.trimEnd().slice(0, -2)); closed = true; break; }
      lines.push(t);
    }
    if (!closed) return false;
    body = lines.join("\n");
  }
  const t = state.push("math_block", "", 0);
  t.block = true;
  t.map = [start, l + 1];
  const labels = [...body.matchAll(LABEL)].map((m) => m[1].trim());
  t.content = body.replace(LABEL, "").trim();
  t.meta = { labels };
  state.line = l + 1;
  return true;
}
function container(state, start, end, silent) {
  const m = /^:::\s*([a-z]+)\s*(.*?)\s*(?:\{#([^{}]+)\})?\s*$/.exec(lineAt(state, start));
  if (!m) return false;
  if (silent) return true;
  let l = start + 1;
  while (l < end && lineAt(state, l).trim() !== ":::") l++;
  const open = state.push("block_open", "section", 1);
  open.map = [start, l];
  open.block = true;
  open.meta = { type: m[1], title: m[2], label: m[3] || "", closed: l < end };
  const max = state.lineMax;
  state.lineMax = l;
  state.md.block.tokenize(state, start + 1, l);
  state.lineMax = max;
  state.push("block_close", "section", -1).meta = { type: m[1] };
  state.line = l + 1;
  return true;
}

const md = new MarkdownIt({ html: false, linkify: false });
md.inline.ruler.before("escape", "math_inline", mathInline);
md.inline.ruler.before("escape", "ref", refInline);
const ALT = { alt: ["paragraph", "blockquote", "list"] };
md.block.ruler.before("fence", "math_block", mathBlock, ALT);
md.block.ruler.before("fence", "container", container, ALT);

/* ---------- parse: front matter, tokens, numbers ---------- */
export function parse(file, { n, lang, source }) {
  const text = (source ?? fs.readFileSync(file, "utf8")).replace(/\r\n/g, "\n");
  const fm = /^---\n([\s\S]*?)\n---\n/.exec(text);
  const meta = {};
  if (fm) for (const line of fm[1].split("\n")) { const m = /^([a-z]+):\s*(.*)$/.exec(line); if (m) meta[m[1]] = m[2].trim().replace(/^"(.*)"$/, "$1"); }
  const offset = fm ? fm[0].split("\n").length - 1 : 0;
  const body = fm ? text.slice(fm[0].length) : text;
  const tokens = md.parse(body, {});
  const doc = { file, n, lang, meta, hasMeta: !!fm, offset, body, tokens, labels: new Map(), refs: [], heads: [], blocks: [], eqs: [], figs: [], dupes: [] };
  const L = lang === "ko" ? 0 : 1;
  const define = (label, entry, line) => {
    if (!label) return;
    if (doc.labels.has(label)) doc.dupes.push({ label, line });
    doc.labels.set(label, { ...entry, id: anchor(label), used: false, line });
  };
  let sec = 0, sub = 0, eq = 0, blk = 0, fig = 0, sol = 0;
  tokens.forEach((t, i) => {
    const line = t.map ? t.map[0] + 1 + offset : 0;
    if (t.type === "heading_open") {
      const text = tokens[i + 1].content, level = +t.tag[1];
      const summary = level === 2 && text.trim() === SUMMARY[lang];
      let num = "";
      if (level === 2 && !summary) { sec++; sub = 0; num = `${n}.${sec}`; }
      else if (level === 3) { sub++; num = `${n}.${sec}.${sub}`; }
      t.meta = { level, num, id: summary ? "summary" : `s${num}`, summary };
      doc.heads.push({ level, num, id: t.meta.id, text, inline: tokens[i + 1], line, summary });
    } else if (t.type === "math_block") {
      const num = t.meta.labels.length ? `${n}.${++eq}` : "";
      t.meta.num = num;
      t.meta.labels.forEach((l) => define(l, { num, kind: "eq" }, line));
      doc.eqs.push({ tex: t.content, labels: t.meta.labels, line });
    } else if (t.type === "block_open") {
      const { type, label } = t.meta;
      if (NUMBERED.has(type)) t.meta.num = `${n}.${++blk}`;
      if (type === "solution") t.meta.k = ++sol;
      define(label, { num: t.meta.num || "", kind: type, word: (BLOCKS[type] || ["", ""])[L] }, line);
      doc.blocks.push({ ...t.meta, line, end: t.map[1] + 1 + offset });
    } else if (t.type === "inline") {
      const kids = t.children || [];
      const solid = kids.filter((k) => !(k.type === "text" && !k.content.trim()));
      if (solid.length === 1 && solid[0].type === "image" && tokens[i - 1]?.type === "paragraph_open") {
        const img = solid[0], src = img.attrGet("src"), num = `${n}.${++fig}`;
        const label = "fig:" + path.basename(src).replace(/(\.cut)?(\.en)?\.[a-z]+$/, "");
        t.meta = { figure: true, src, num, label, caption: img.children || [], captionText: img.content };
        tokens[i - 1].hidden = tokens[i + 1].hidden = true;
        define(label, { num, kind: "fig", word: FIGURE_WORD[L] }, line);
        doc.figs.push({ src, label, caption: img.content, line });
      }
      const walk = (ks) => ks.forEach((k) => { if (k.type === "ref") doc.refs.push({ ...k.meta, line }); if (k.type === "image" && k.children) walk(k.children); });
      walk(kids);
    }
  });
  return doc;
}

// "eq:ladder" in this document, "2:eq:ladder" in document 2 of the same set
export function findLabel(key, doc, docs) {
  const m = /^(\d+):(.+)$/.exec(key);
  const d = m ? docs.find((x) => x.n === +m[1]) : doc;
  const hit = d && d.labels.get(m ? m[2] : key);
  return hit ? { ...hit, doc: d, hit } : null;
}

/** What the question window sends to a model: the source of each section, with the printed numbers in place of the labels.
 *  refs: printed reference → id on the page */
export function sourceText(doc, docs) {
  const L = doc.lang === "ko" ? 0 : 1, line = (x) => x.line - 1 - doc.offset;
  const rows = doc.body.split("\n"), refs = {}, name = (type) => (BLOCKS[type] || [type, type])[L];
  for (const h of doc.heads) { rows[line(h)] = `${h.num} ${h.text}`.trim(); if (h.num) refs[h.num] = h.id; }
  for (const b of doc.blocks) rows[line(b)] = `[${`${name(b.type)} ${b.num || ""}`.trim()}] ${b.title}`.trim();
  for (const f of doc.figs) rows[line(f)] = `[${FIGURE_WORD[L]} ${doc.labels.get(f.label)?.num}] ${f.caption}`;
  for (const l of doc.labels.values()) if (l.num) refs[l.kind === "eq" ? `(${l.num})` : `${l.word} ${l.num}`] = l.id;
  // homework has no ##: each problem is a section, and so is each solution. A closed solution has no place on the page
  // (sol-1-text is there once it is open) and no number, so that it is never sent before the reader has seen it
  const h2 = doc.heads.filter((h) => h.level === 2), cuts = h2.length ? h2 : doc.blocks.filter((b) => ["problem", "solution"].includes(b.type)).map((b) => (b.type === "problem"
    ? { line: b.line, id: anchor(b.label), num: b.num, text: b.title } : { line: b.line, id: `sol-${b.k}-text`, num: "", text: `${name("solution")} ${b.title && `(${b.title})`}`.trim(), shut: true }));
  const from = [0, ...cuts.map(line)];
  const where = (l) => cuts.filter((h) => h.line <= l).length; // which section a line stands in
  const sections = [{ id: "", num: "", title: "" }, ...cuts.map((h) => ({ id: h.id, num: h.num, title: h.text, shut: h.shut }))].map((s, i, all) => {
    const raw = rows.slice(from[i], from[i + 1]).filter((r) => r.trim() !== ":::").join("\n"), uses = new Set();
    const see = (key) => { const f = findLabel(key, doc, docs); if (f && f.doc === doc && where(f.line) !== i) uses.add(where(f.line)); return f; };
    const text = raw.replace(/\\eqref\{([^{}]+)\}/g, (_, k) => `(${see(k)?.num ?? "?"})`)
      .replace(/\\ref\{([^{}]+)\}/g, (_, k) => { const f = see(k); return f ? `${f.word || ""} ${f.num}`.trim() : "?"; })
      .replace(LABEL, (_, k) => (doc.labels.get(k.trim())?.num ? `\\tag{${doc.labels.get(k.trim()).num}}` : "")).trim();
    const inside = [...doc.labels.values()].filter((l) => l.num && where(l.line) === i).map((l) => l.num);
    if (s.shut) uses.add(all.findLastIndex((x, j) => j < i && !x.shut));
    return { ...s, text, parts: doc.heads.filter((h) => h.level === 3 && where(h.line) === i).map((h) => h.id), numbers: s.shut ? [] : inside, uses: [...uses].filter((u) => !all[u].shut) };
  });
  // the text before the first section is a section only if there is any; "uses" are places in the list
  const skip = sections[0].text ? 0 : 1;
  return { sections: sections.slice(skip).map((s) => ({ ...s, uses: s.uses.map((u) => u - skip).filter((u) => u >= 0) })), refs };
}

/* ---------- render ---------- */
// A solution is behind a button, each part behind its own. Until it is opened its text is not in the page, so that it is
// not found, selected, copied or sent along with a question (theme/read.js takes it out of the <template> and puts it back).
function shutter(t, i, doc, word, part) {
  const ko = doc.lang === "ko", { k } = t[i].meta;
  let end = i;
  while (t[end] && t[end].type !== "block_close") end++;
  const doubt = t.slice(i, end).some((x) => x.type === "inline" && DOUBT.test(x.content)), name = part ? ` (${esc(part)})` : "";
  return `<section class="blk solution" id="sol-${k}"><button type="button" class="sol" aria-expanded="false">${ko ? `<span>${word}${name} 열기</span><span>${word}${name} 가리기</span>` : `<span>Show solution${name}</span><span>Hide solution${name}</span>`}</button>${doubt ? `<small>${ko ? "확인할 곳 있음" : "To check"}</small>` : ""}<template>\n`;
}
const tailOf = (t) => { const m = t?.type === "text" ? /^\S{1,12}(?=\s|$)/.exec(t.content) : null; return m ? m[0] : ""; };
export function plain(text) { return text.replace(/\$([^$]+)\$/g, "$1").replace(/[*_`\\{}]/g, ""); }

/** a title with formulas, without the block around it */
export const titleHtml = (s) => String(s || "").split(/\$([^$]+)\$/).map((x, i) => (i % 2 ? katex.renderToString(x, { throwOnError: false, strict: "ignore", output: "html", macros: { ...MACROS } }) : esc(x))).join("");
/** the tokens inside a block of doc.blocks, for a page that puts the blocks together in its own way (engine/book-page.mjs) */
export function inside(doc, b) { const i = doc.tokens.findIndex((t) => t.type === "block_open" && t.map[0] + 1 + doc.offset === b.line), j = doc.tokens.findIndex((t, k) => k > i && t.type === "block_close"); return doc.tokens.slice(i + 1, j); }

export function render(doc, { docs, href, dir, tokens = doc.tokens }) {
  const L = doc.lang === "ko" ? 0 : 1;
  const err = [];
  const inline = (kids) => md.renderer.renderInline(kids, md.options, env);
  const env = { inline: true };
  // "$\\gamma$이면" must not break between the formula and the particle, nor "($x$" after the bracket
  const R = {
    math_inline: (t, i) => {
      const html = tex(t[i].content, false, (m) => err.push(m)), tail = tailOf(t[i + 1]);
      if (!tail) return html;
      return t[i].content.length <= 32 ? `<span class="nb">${html}${esc(tail)}</span>` : `${html}\u2060${esc(tail)}`;
    },
    text: (t, i) => esc(t[i - 1]?.type === "math_inline" ? t[i].content.slice(tailOf(t[i]).length) : t[i].content),
    math_block: (t, i) => {
      const { num, labels } = t[i].meta;
      const id = labels.length ? ` id="${anchor(labels[0])}"` : "";
      const more = labels.slice(1).map((l) => `<span id="${anchor(l)}"></span>`).join("");
      return `<div class="eq"${id}>${more}<div class="eq-m" tabindex="-1">${tex(t[i].content, true, (m) => err.push(m))}</div>${num ? `<span class="eq-n">(${num})</span>` : ""}</div>\n`;
    },
    ref: (t, i) => {
      const { kind, key } = t[i].meta;
      const f = findLabel(key, doc, docs);
      if (!f) return `<span class="bad">(??)</span>`;
      const url = (f.doc === doc ? "" : href(f.doc)) + "#" + f.id;
      return `<a class="xref" href="${url}">${kind === "eqref" ? `(${f.num})` : esc(`${f.word || ""} ${f.num}`.trim())}</a>`;
    },
    heading_open: (t, i) => {
      const { level, num, id } = t[i].meta;
      return `<h${level} id="${id}">${num ? `<span class="hn">${num}</span> ` : ""}`;
    },
    block_open: (t, i) => {
      const { type, title, num, label } = t[i].meta;
      const word = (BLOCKS[type] || [type, type])[L];
      const id = label ? ` id="${anchor(label)}"` : "";
      if (type === "solution") return shutter(t, i, doc, word, title);
      const head = `<b>${word}${num ? " " + num : ""}</b>${title ? ` ${md.renderInline(title)}` : ""}`;
      return `<section class="blk ${type}"${id}><p class="blk-h">${head}</p>\n`;
    },
    block_close: (t, i) => (t[i].meta.type === "solution" ? "</template></section>\n" : "</section>\n"),
    table_open: () => `<div class="tbl"><table>`,
    table_close: () => `</table></div>\n`,
    image: (t, i) => `<img src="${esc(t[i].attrGet("src"))}" alt="${esc(t[i].content)}">`,
  };
  const saved = {};
  for (const k of Object.keys(R)) { saved[k] = md.renderer.rules[k]; md.renderer.rules[k] = R[k]; }
  const ri = md.renderer.renderInline;
  let html = "";
  try {
    // figures are inline tokens of their own: swap them in while rendering
    const parts = [];
    let from = 0;
    tokens.forEach((t, i) => {
      if (t.type !== "inline" || !t.meta?.figure) return;
      parts.push(md.renderer.render(tokens.slice(from, i - 1), md.options, env));
      const { src, num, label, caption } = t.meta;
      const file = path.join(dir, src);
      // a picture cut out of a PDF (name.cut.svg) keeps the original's own colours, so it goes in as a picture, not as one of our drawings
      const art = /\.cut\.svg$/.test(src) ? `<img class="cut" src="${esc(src)}" alt="${esc(plain(t.meta.captionText))}" loading="lazy">`
        : /\.svg$/.test(src) && fs.existsSync(file) ? drawing(doc.lang === "en" && fs.existsSync(file.replace(/svg$/, "en.svg")) ? file.replace(/svg$/, "en.svg") : file, plain(t.meta.captionText)) : `<img src="${esc(src)}" alt="${esc(plain(t.meta.captionText))}" loading="lazy">`;
      parts.push(`<figure id="${anchor(label)}">${art}<figcaption><b>${FIGURE_WORD[L]} ${num}</b> ${inline(caption)}</figcaption></figure>\n`);
      from = i + 2;
    });
    parts.push(md.renderer.render(tokens.slice(from), md.options, env));
    html = parts.join("");
    doc.headHtml = doc.heads.map((h) => ({ ...h, html: inline(h.inline.children) }));
  } finally {
    md.renderer.renderInline = ri;
    for (const k of Object.keys(R)) { if (saved[k]) md.renderer.rules[k] = saved[k]; else delete md.renderer.rules[k]; }
  }
  return { html, errors: err };
}

export function drawing(file, title = "") {
  const svg = fs.readFileSync(file, "utf8").replace(/^[\s\S]*?(?=<svg)/, "").trim();
  return svg.replace(/^<svg([^>]*)>/, (_, a) => `<svg${a.replace(/\s(class|role|aria-[a-z]+|width|height)="[^"]*"/g, "")} class="fig" ${title ? `role="img" aria-label="${esc(title)}"` : 'aria-hidden="true"'}>`);
}
