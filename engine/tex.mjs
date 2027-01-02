// The LaTeX source of a PDF → the text of its sections, formulas as LaTeX that works anywhere (own macros written out).
// Used for copying out of the PDF viewer and by the question window. Headings are matched with the PDF's bookmarks, and every
// number (formula, theorem, figure) is taken from the PDF, never counted here.
import katex from "katex";

const OPEN = "\uE000", CLOSE = "\uE001"; // around the number of a formula put aside

/** The balanced {…} or […] at i → [inside, end], or null */
function group(s, i, a = "{", b = "}") {
  if (s[i] !== a) return null;
  for (let j = i, d = 0; j < s.length; j++) {
    if (s[j] === "\\") { j++; continue; }
    if (s[j] === a) d++; else if (s[j] === b && --d === 0) return [s.slice(i + 1, j), j + 1];
  }
  return null;
}
const skip = (s, i) => { while (/\s/.test(s[i] || "")) i++; return i; };
function arg(s, i) { // one argument: a group, a command or a character
  i = skip(s, i);
  const g = group(s, i);
  if (g) return g;
  const c = /^\\(?:[A-Za-z@]+|.)/.exec(s.slice(i, i + 60)); // a command
  return c ? [c[0], i + c[0].length] : s[i] ? [s[i], i + 1] : ["", i];
}


/* ---------- what the typesetter does not know ---------- */
// LaTeX commands KaTeX has no idea of. A formula that leaves this site has to stand on its own, so they are written out too.
export const FALLBACK = {
  "\\mbox": "\\text{#1}", "\\textsc": "\\text{#1}", "\\textsl": "\\textit{#1}", "\\textup": "\\text{#1}", "\\ensuremath": "#1", "\\textquotedbl": "\"", "\\slashed": "\\not{#1}", "\\dj": "đ", "\\qedhere": "", "\\sideset": "#3#2",
  "\\raisebox": "#2", "\\cancelto": "\\overset{#1}{\\cancel{#2}}", "\\intertext": "\\text{#1}", "\\shortintertext": "\\text{#1}",
  "\\nicefrac": "#1/#2", "\\textsuperscript": "^{\\text{#1}}", "\\textsubscript": "_{\\text{#1}}",
  // switches of the font, which say nothing once the formula stands alone
  "\\normalfont": "", "\\upshape": "", "\\itshape": "", "\\bfseries": "", "\\mdseries": "", "\\rmfamily": "", "\\sffamily": "",
  "\\ttfamily": "", "\\normalsize": "", "\\footnotesize": "", "\\scriptsize": "", "\\protect": "", "\\xspace": "",
};
// environments of the same kind: the small ones are not in KaTeX
const ENVS = { psmallmatrix: "pmatrix", bsmallmatrix: "bmatrix", vsmallmatrix: "vmatrix", Bsmallmatrix: "Bmatrix", Vsmallmatrix: "Vmatrix", subarray: "array" };
export const envs = (s) => s.replace(/\\(begin|end)\{(\w+)\}/g, (m, k, e) => (ENVS[e] ? `\\${k}{${ENVS[e]}}` : m));

// Does the typesetter know this command? Asked once per name.
const KNOWN = new Map();
function known(c) {
  if (!KNOWN.has(c)) {
    const fine = (t) => { try { katex.renderToString(t, { throwOnError: true, strict: "ignore" }); return true; } catch { return false; } };
    KNOWN.set(c, fine(`${c} x`) || fine(`${c}{x}{y}{z}`)); // one that takes arguments has to be asked with some
  }
  return KNOWN.get(c);
}
/** Old material lost the space between a command and the letter after it (\equivk_B). Puts it back where the beginning is a
 *  command the typesetter knows and exactly one letter follows, so that \pIIIfigeight is not read as \pi IIfigeight. */
export function respace(s) {
  return s.replace(/\\[A-Za-z]+/g, (c) => {
    if (known(c)) return c;
    for (let k = c.length - 1; k > 2; k--) {
      const head = c.slice(0, k), rest = c.slice(k);
      if (/^[A-Za-z](?![A-Za-z])/.test(rest) && known(head)) return `${head} ${rest}`;
    }
    return c;
  });
}

/** Last of all: a formula the typesetter cannot read stays as text, so that nothing broken leaves the site. Gives their number. */
export function onlyGood(doc) {
  let left = 0;
  for (const sec of [...(doc.sections || []), ...(doc.source ? [{ get text() { return doc.source; }, set text(v) { doc.source = v; } }] : [])]) for (let round = 0; round < 4; round++) { // taking one apart can pair the $ around it anew
    const was = sec.text;
    sec.text = String(sec.text || "").replace(/\$\$([\s\S]+?)\$\$|\$([^$\n]+)\$/g, (all, shown, inline) => {
      const tex = (shown ?? inline).replace(/\\tag\{[^}]*\}/g, "").trim();
      try { katex.renderToString(tex, { displayMode: !!shown, throwOnError: true, strict: "ignore" }); return all; }
      catch { left++; return ` ${(shown ?? inline).replace(/\\tag\{[^}]*\}/g, " ").trim()} `; }
    });
    if (sec.text === was) break;
  }
  return left;
}

/* ---------- macros ---------- */
const KEEP = /^\\(?:part|chapter|section|subsection|subsubsection|paragraph|item|begin|end|label|ref|eqref|caption|frac|sqrt|text|mathrm|emph|textbf|the\w+)$/;
const LAYOUT = /\\(?:clearpage|newpage|setcounter|addtocounter|vspace|vskip|hrule|noindent|begin\{tikzpicture\}|includegraphics|markboth|addcontentsline|refstepcounter|phantomsection|fcolorbox|colorbox|raisebox)/;
export function readMacros(tex) {
  const out = {};
  for (const m of tex.matchAll(/\\(?:re)?(?:new|provide)command\*?\s*\{?(\\[A-Za-z@]+)\}?\s*(?:\[\d\])?\s*(\[[^\]]*\])?\s*|\\DeclareMathOperator\*?\s*\{?(\\[A-Za-z@]+)\}?\s*|\\def\s*(\\[A-Za-z@]+)(?:#\d)*\s*/g)) {
    const g = group(tex, m.index + m[0].length), name = m[1] || m[3] || m[4];
    if (g && !m[2]) out[name] = m[3] ? `\\operatorname{${g[0]}}` : g[0]; // one with an optional argument stays as written
  }
  return out;
}
/** The body of a macro with its arguments put in. A command and a letter must stay apart: \\left\\langle#1 with x' is \\left\\langle x', never \\langlex'. */
function fill(body, args) {
  let out = "", at = 0;
  for (const m of body.matchAll(/#(\d)/g)) {
    const a = args[+m[1] - 1] ?? "";
    out += body.slice(at, m.index);
    if (/\\[A-Za-z@]+$/.test(out) && /^[A-Za-z]/.test(a)) out += " ";
    out += a; at = m.index + m[0].length;
    if (/\\[A-Za-z@]+$/.test(out) && /^[A-Za-z]/.test(body.slice(at))) out += " ";
  }
  return out + body.slice(at);
}
/** What a macro stands for, made to sit where it stood: apart from a command before it (\equiv\kB is \equiv k_B), and in braces
 *  where just one thing is taken (x^\kB, \hat\kB, either half of \frac\kB\kB). theme/copy.js has the same. */
const HUGS = /(?:[\^_]|\\[dt]?frac|\\sqrt|\\(?:hat|bar|vec|tilde|dot|ddot|check|breve|overline|underline|widehat|widetilde|overrightarrow))\s*$/;
function seat(before, put) {
  let head = before.trimEnd(), half = head.replace(/(?:\\[A-Za-z]+|[^\\{}])$/, ""); // the first half of a fraction, taken off
  if (head.endsWith("}")) for (let i = head.length - 1, d = 0; i >= 0; i--) {
    if (head[i - 1] === "\\") { i--; continue; }
    if (head[i] === "}") d++; else if (head[i] === "{" && --d === 0) { half = head.slice(0, i); break; }
  }
  const one = HUGS.test(head) || (half !== head && /\\[dt]?frac\s*$/.test(half));
  if (one && put && !/^\s*(?:\\?[A-Za-z0-9]|\\[A-Za-z]+|\{[^{}]*\})\s*$/.test(put)) return `{${put}}`;
  return /\\[A-Za-z@]+$/.test(before) && /^[A-Za-z]/.test(put) ? ` ${put}` : put;
}
export const PICTURE = "[그림]"; // what tools/macros.mjs writes for a command that draws
export function expand(s, macros, depth = 0) {
  if (depth > 8) return s;
  let out = "", at = 0, hit = false;
  for (const re = /\\[A-Za-z@]+/g; ;) {
    const m = re.exec(s);
    if (!m) break;
    const body = Object.hasOwn(macros, m[0]) ? macros[m[0]] : undefined;
    if (body === undefined || KEEP.test(m[0])) continue;
    if (body === PICTURE) { // a command that draws a picture: it and its optional argument leave, a word stays in their place
      let e = re.lastIndex, o = group(s, e, "[", "]");
      out += s.slice(at, m.index) + "\\text{[그림]}"; at = re.lastIndex = o ? o[1] : e; hit = true;
      continue;
    }
    let end = re.lastIndex, n = Math.max(0, ...[...body.matchAll(/#(\d)/g)].map((x) => +x[1])), args = [];
    for (let i = 0; i < n; i++) { const [a, e] = arg(s, end); args.push(a); end = e; }
    let put = LAYOUT.test(body) ? args.join(" ") : fill(body, args);
    put = seat((m.index - at < 400 ? out.slice(-400) : "") + s.slice(Math.max(at, m.index - 400), m.index), put);
    if (/\\[A-Za-z@]+$/.test(put) && /[A-Za-z]/.test(s[end] || "")) put += " ";
    out += s.slice(at, m.index) + put; at = re.lastIndex = end; hit = true;
  }
  out += s.slice(at);
  return hit ? expand(out, macros, depth + 1) : out;
}

/* ---------- formulas ---------- */
const DISPLAY = /\\begin\{(equation|align|gather|multline|eqnarray|alignat|flalign|displaymath|math)(\*?)\}([\s\S]*?)\\end\{\1\2\}|(?<!\\)\\\[([\s\S]*?)\\\]|\$\$([\s\S]*?)\$\$/g;
function rows(s) { // at \\ outside inner environments and groups
  const out = []; let d = 0, at = 0;
  for (const re = /\\begin\b|\\end\b|\\\\(?:\[[^\]]*\])?|\\[{}]|[{}]/g; ;) {
    const m = re.exec(s);
    if (!m) break;
    if (m[0] === "\\begin" || m[0] === "{") d++; else if (m[0] === "\\end" || m[0] === "}") d--;
    else if (m[0].startsWith("\\\\") && d === 0) { out.push(s.slice(at, m.index)); at = re.lastIndex; }
  }
  return [...out, s.slice(at)].filter((r) => r.trim());
}
const tidy = (s) => respace(envs(clean(s)));
const clean = (s) => s.replace(/(\\(?:text|mbox|textrm)\{(?:[^{}$]|\{[^{}]*\})*)\$([^$]*)\$/g, "$1}$2\\text{").replace(/\\text\{\}/g, "").replace(/\\label\{[^}]*\}|⟦[^⟧]*⟧|\\(?:notag|nonumber)\b|\\(?:displaystyle|limits)(?![A-Za-z])/g, (m) => (/displaystyle|limits/.test(m) ? m : "")).replace(/\s+/g, " ").trim();
function display(kind, star, body) {
  const list = /^(?:equation|displaymath|math)?$/.test(kind) ? [body] : rows(body).map((r) => r.trim());
  const labels = (r) => [...r.matchAll(/\\label\{([^}]*)\}|⟦(\w+:\d+)⟧/g)].map((m) => m[1] || m[2]);
  return { shown: true, kind, rows: list.map((r) => ({ tex: tidy(r), labels: labels(r), no: null, counted: !!kind && !star && !/^(?:displaymath|math)$/.test(kind) && !/\\(?:notag|nonumber|tag)\b/.test(r) })), one: kind === "multline" };
}
function write(f) {
  if (!f.shown) return `$${f.tex}$`;
  const no = f.rows.filter((r) => r.no);
  if (f.rows.length === 1) return `\n\n$$\n${f.rows[0].tex}${no.length ? `\n\\tag{${no[0].no}}` : ""}\n$$\n\n`;
  const env = f.kind === "align" || f.kind === "eqnarray" || f.kind === "alignat" || f.kind === "flalign" ? "aligned" : "gathered";
  return `\n\n$$\n\\begin{${env}}\n${f.rows.map((r) => r.tex + (r.no && no.length > 1 ? ` \\qquad (${r.no})` : "")).join(" \\\\\n")}\n\\end{${env}}${no.length === 1 ? `\n\\tag{${no[0].no}}` : ""}\n$$\n\n`;
}

/* ---------- words ---------- */
const NAMES = { definition: "정의", theorem: "정리", proposition: "명제", lemma: "보조정리", corollary: "따름정리", example: "예제", problem: "문제", exercise: "연습문제", figure: "그림", table: "표", postulate: "공준", proof: "증명", solution: "풀이", remark: "참고", procedure: "절차" };
const EN = (k) => k[0].toUpperCase() + k.slice(1);
const GONE = /^(?:label|vspace|hspace|vskip|cite|includegraphics|setcounter|addtocounter|input|include|pagestyle|thispagestyle|color|fontsize|linespread|addcontentsline|markboth|markright|hypertarget|phantomsection|setlength|bibliography|index|needspace|enlargethispage|definecolor|pdfbookmark|rule|captionsetup|stepcounter|refstepcounter|usepackage|graphicspath|newcommand|renewcommand|providecommand)$/;
const SIGN = { S: "§", P: "¶", textasciitilde: "~", ldots: "…", dots: "…", textellipsis: "…", textendash: "–", textemdash: "—", textbackslash: "\\", textbar: "|", copyright: "©", ss: "ß", o: "ø", O: "Ø", ae: "æ", AA: "Å", aa: "å", l: "ł", i: "ı", quad: " ", qquad: "  ", textdegree: "°", textbullet: "•", textquotesingle: "'", LaTeX: "LaTeX", TeX: "TeX", dag: "†", and: ", " };
const MARK = { "'": "\u0301", "`": "\u0300", "^": "\u0302", '"': "\u0308", "~": "\u0303", c: "\u0327", v: "\u030C", "=": "\u0304", ".": "\u0307" };

/** Text without formulas (they stand in it as numbers) → plain words. ref(label, eq) gives a printed number, name(env) "정의 1.1". */
function plain(s, ref, name) {
  let out = "", i = 0;
  const lists = [];
  const para = () => { out = out.replace(/[ \n]*$/, "") + "\n\n"; }, line = () => { out = out.replace(/[ \n]*$/, "") + "\n"; };
  while (i < s.length) {
    const c = s[i];
    if (c === "⟦") {
      const m = /^⟦([^⟧]*)⟧/.exec(s.slice(i, i + 200)); i += m ? m[0].length : 1;
      const r = m && /^r:(\w+):(\w+:\d+)/.exec(m[1]); if (r) out += ref(r[2], r[1] === "eqref");
      continue;
    }
    if (c === "{" || c === "}") { i++; continue; }
    if (c === "~") { out += " "; i++; continue; }
    if (c === "&") { out += " | "; i++; continue; }
    if (s.startsWith("---", i)) { out += "—"; i += 3; continue; }
    if (s.startsWith("--", i)) { out += "–"; i += 2; continue; }
    if (s.startsWith("``", i)) { out += "“"; i += 2; continue; }
    if (s.startsWith("''", i)) { out += "”"; i += 2; continue; }
    if (c === "`") { out += "‘"; i++; continue; }
    if (c === "\n") { const m = /^\s*/.exec(s.slice(i))[0]; if ((m.match(/\n/g) || []).length > 1) para(); else if (!/[\s]$/.test(out)) out += " "; i += m.length; continue; }
    if (c !== "\\") { out += c; i++; continue; }
    const cmd = /^\\(?:([A-Za-z@]+)\*?|([\s\S]))/.exec(s.slice(i, i + 80));
    if (!cmd) { i++; continue; }
    let j = i + cmd[0].length;
    if (cmd[2]) {
      if (cmd[2] === "\\") { const o = group(s, j, "[", "]"); i = o ? o[1] : j; line(); continue; }
      if (MARK[cmd[2]]) { const [a, e] = arg(s, j); out += (a.replace(/^\\([ij])$/, "$1") + MARK[cmd[2]]).normalize("NFC"); i = e; continue; }
      out += /[,;: ]/.test(cmd[2]) ? " " : /[!/@-]/.test(cmd[2]) ? "" : cmd[2]; i = j; continue;
    }
    const n = cmd[1];
    if (/\s/.test(s[j] || "") && !SIGN[n]) j = skip(s, j);
    if (n === "begin" || n === "end") {
      const g = group(s, j); if (!g) { i = j; continue; }
      const env = g[0].replace("*", ""); i = g[1];
      if (n === "end") { if (/^(?:itemize|enumerate|description|parts)$/.test(env)) lists.pop(); if (!/^(?:center|minipage|small|tabular\w*)$/.test(env)) para(); else line(); continue; }
      para();
      if (/^(?:itemize|enumerate|description|parts)$/.test(env)) lists.push(env === "enumerate" ? 0 : env === "parts" ? "a" : null);
      if (/^(?:tabular\w*|longtable|array|minipage|multicols)$/.test(env)) { let o = group(s, skip(s, i), "[", "]"); if (o) i = o[1]; if (env === "tabularx" || env === "tabular*") i = arg(s, i)[1]; i = arg(s, i)[1]; continue; }
      const o = group(s, skip(s, i), "[", "]"); if (o) i = o[1];
      if (NAMES[env] && !/^(?:figure|table)$/.test(env)) out += `[${name(env)}] ` + (o && !/=/.test(o[0]) ? plain(o[0], ref, name).trim() + "\n" : "");
      continue;
    }
    if (n === "item") {
      line(); const o = group(s, skip(s, j), "[", "]"), k = lists.length - 1, pad = "  ".repeat(Math.max(k, 0));
      if (o) { out += pad + "- " + plain(o[0], ref, name).trim() + " "; i = o[1]; continue; }
      if (typeof lists[k] === "number") out += `${pad}${++lists[k]}. `; else if (typeof lists[k] === "string") { out += `${pad}(${lists[k]}) `; lists[k] = String.fromCharCode(lists[k].charCodeAt(0) + 1); } else out += pad + "- ";
      i = j; continue;
    }
    if (/^(?:eq|c|C|auto|page|name)?ref$/.test(n)) { const g = group(s, j); if (g) { out += ref(g[0], n === "eqref"); i = g[1]; continue; } }
    if (n === "caption") { const o = group(s, j, "[", "]"), g = group(s, o ? o[1] : j); if (g) { const env = /\\begin\{table/.test(s.slice(Math.max(0, i - 4000), i).split(/\\begin\{figure/).at(-1)) ? "table" : "figure"; para(); out += `[${name(env)}] ` + plain(g[0], ref, name).trim(); i = g[1]; para(); continue; } }
    if (n === "footnote") { const g = group(s, j); if (g) { out += ` (${plain(g[0], ref, name).trim()})`; i = g[1]; continue; } }
    if (n === "href" || n === "texorpdfstring" || n === "textcolor") { const [a, e] = arg(s, j), [b, f] = arg(s, e); out += plain(n === "texorpdfstring" ? a : b, ref, name); i = f; continue; }
    if (SIGN[n] !== undefined) { out += SIGN[n]; i = j; if (s[i] === " " && n !== "S") i++; continue; }
    if (MARK[n]) { const [a, e] = arg(s, j); out += (a + MARK[n]).normalize("NFC"); i = e; continue; }
    // what is left: styles keep their argument, layout loses it
    const drop = GONE.test(n);
    for (let g; (g = group(s, j, "[", "]"));) j = g[1];
    if (drop) for (let g; (g = group(s, j));) j = g[1];
    i = j;
  }
  return out;
}

const letters = (s) => s.replace(new RegExp(`${OPEN}\\d+${CLOSE}|\\$[^$]*\\$`, "g"), "").replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();
const near = (a, b) => {
  if (!a || !b) return false;
  if (a === b) return true;
  const g = (s) => { const o = new Map(); for (let i = 0; i < s.length - 1; i++) o.set(s.slice(i, i + 2), (o.get(s.slice(i, i + 2)) || 0) + 1); return o; }, x = g(a), y = g(b);
  let n = 0; for (const [k, v] of x) n += Math.min(v, y.get(k) || 0);
  return (2 * n) / Math.max(a.length + b.length - 2, 1) > .75;
};

/** The longest common sequence of headings → [[section of the PDF, its parts of the source]] */
function match(parts, sections) {
  const H = sections.map((s) => letters(s.title)), n = parts.length, m = H.length, L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1)), eq = (i, j) => near(parts[i].key, H[j]);
  const E = parts.map((_, i) => H.map((_, j) => eq(i, j)));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = E[i][j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const pairs = []; // [section of the PDF, its parts]
  for (let i = 0, j = 0; i < n;) {
    if (j < m && E[i][j] && L[i][j] === L[i + 1][j + 1] + 1) { pairs.push([sections[j], [parts[i]]]); i++; j++; }
    else if (j < m && L[i][j + 1] >= L[i + 1][j]) j++;
    else { pairs.at(-1)?.[1].push({ ...parts[i], extra: true }); i++; }
  }
  return pairs;
}

/** Of the "(n)" a section shows at the right margin, those that count on by one: n of them, or null. "(210)" of a table drops out. */
function chain(eqs, n) {
  const next = (a, b) => { const x = /^(.*?)(\d+)$/.exec(a), y = /^(.*?)(\d+)$/.exec(b); return x && y && x[1] === y[1] && +y[2] === +x[2] + 1; };
  for (let i = 0; n && i < eqs.length; i++) {
    const run = [eqs[i]];
    for (let j = i + 1; j < eqs.length && run.length < n; j++) if (next(run.at(-1), eqs[j])) run.push(eqs[j]);
    if (run.length === n) return run;
  }
  return null;
}

/** Puts the text of the source into the sections that pdfText() read from the PDF. macros: given ones beat the source's own. */
export function withSource(doc, src, macros = null) {
  let tex = src.replace(/\r/g, "").replace(/(^|[^\\])%.*$/gm, "$1");
  macros = { ...FALLBACK, ...readMacros(tex), ...macros };
  const from = tex.indexOf("\\begin{document}"); if (from >= 0) tex = tex.slice(from + 16);
  tex = tex.replace(/\\end\{document\}[\s\S]*$/, "").replace(/\\begin\{(tikzpicture|pgfpicture|circuitikz|axis|filecontents\*?|comment)\}[\s\S]*?\\end\{\1\}/g, "");
  tex = expand(tex, macros).replace(/\\begin\{(tikzpicture|pgfpicture|circuitikz|axis)\}[\s\S]*?\\end\{\1\}/g, "");
  const math = [], aside = (f) => `${OPEN}${math.push(f) - 1}${CLOSE}`;
  tex = tex.replace(DISPLAY, (_, kind = "", star, body, a, b) => aside(display(kind, star, body ?? a ?? b)))
    .replace(/(?<!\\)\$((?:\\[\s\S]|[^$\\])+?)\$|\\\(([\s\S]+?)\\\)/g, (_, a, b) => aside({ shown: false, tex: tidy(a ?? b) }));
  // cut at the headings
  const cuts = [];
  for (const re = /\\(part|chapter|section|subsection|subsubsection|partdivider)\*?\s*(?=[[{])/g; ;) {
    const m = re.exec(tex); if (!m) break;
    let j = re.lastIndex; const o = group(tex, j, "[", "]"); if (o) j = skip(tex, o[1]);
    const g = group(tex, j); if (!g) continue;
    cuts.push({ a: m.index, b: g[1], title: g[0].replace(/\\texorpdfstring\s*/g, "") }); re.lastIndex = g[1];
  }
  const parts = cuts.map((c, i) => ({ ...c, key: letters(plain(c.title, () => "", () => "")), body: tex.slice(c.b, cuts[i + 1]?.a ?? tex.length) }));
  const pairs = match(parts, doc.sections);
  // numbers: the k-th counted row of a section is the k-th "(n)" of the PDF there, if there are as many
  const no = new Map(), names = new Map(), ko = (doc.sections.reduce((k, s) => k + (s.text.match(/[가-힣]/g) || []).length, 0) > 200);
  const word = (env) => (ko ? NAMES[env] : EN(env));
  for (const [sec, list] of pairs) {
    const body = list.map((p) => p.body).join("\n"), counted = [...body.matchAll(new RegExp(`${OPEN}(\\d+)${CLOSE}`, "g"))].flatMap((x) => (math[x[1]].rows || []).filter((r) => r.counted));
    const eqs = counted.length === sec.eqs.length ? sec.eqs : chain(sec.eqs, counted.length);
    if (eqs) counted.forEach((r, k) => { r.no = eqs[k]; r.labels.forEach((l) => no.set(l, r.no)); });
    if (sec.num) for (const l of body.slice(0, 200).matchAll(/^\s*(?:\\label\{([^}]*)\}|⟦(\w+:\d+)⟧)/g)) no.set(l[1] || l[2], sec.num);
    // theorem-like blocks and captions, in the order of the PDF
    const left = sec.labels.map((x) => [...x]), here = [];
    for (const b of body.matchAll(/\\begin\{(\w+)\*?\}|\\caption\b/g)) {
      const env = b[1] || (/\\begin\{table/.test(body.slice(0, b.index).split(/\\begin\{figure/).at(-1)) ? "table" : "figure");
      if (!NAMES[env] || (b[1] && /^(?:figure|table)$/.test(env))) continue;
      const i = left.findIndex(([w]) => w === NAMES[env] || w === EN(env) || (env === "example" && w === "예")), hit = i < 0 ? null : left.splice(i, 1)[0];
      here.push([env, hit ? `${hit[0]} ${hit[1]}` : word(env)]);
      if (hit) { const l = /\\label\{([^}]*)\}|⟦((?!r:|pg:|equation)\w+:\d+)⟧/.exec(body.slice(b.index, b.index + 1500)); if (l && !no.has(l[1] || l[2])) no.set(l[1] || l[2], hit[1]); }
    }
    names.set(sec, here);
  }
  const back = (s) => s.replace(new RegExp(`${OPEN}(\\d+)${CLOSE}`, "g"), (_, i) => write(math[i])).replace(/[ \t]+\n/g, "\n").replace(/\n +(?!- |\d+\. |\(\w\) )/g, "\n").replace(/\n{3,}/g, "\n\n").replace(/(\S) {2,}/g, "$1 ").trim();
  for (const [sec, list] of pairs) {
    const here = names.get(sec), name = (env) => { const i = here.findIndex(([e]) => e === env); return i < 0 ? word(env) || env : here.splice(i, 1)[0][1]; };
    const ref = (l, eqn) => { const k = no.get(l); return k ? (eqn ? `(${k})` : k) : ""; };
    const text = list.map((p, i) => `${i ? "" : sec.num ? sec.num + " " : ""}${back(plain(p.title, ref, name)).replace(/\s+/g, " ")}\n\n${back(plain(p.body, ref, name))}`).join("\n\n");
    if (text.length > sec.text.length * .25) sec.text = text;
  }
  if (pairs.length > doc.sections.length * .4) return { ...doc, tex: true };
  // other bookmarks than headings (a problem book): the whole source in one piece, for copying alone
  const ref = (l, eqn) => { const k = no.get(l); return k ? (eqn ? `(${k})` : k) : ""; };
  return { ...doc, tex: true, source: back(plain(tex, ref, word)) };
}

/** The same for a PDF made from Markdown with $…$: headings, then the text nearly as it stands */
export function withMarkdown(doc, src, macros = {}) {
  macros = { ...FALLBACK, ...macros };
  const parts = [];
  for (const p of expand(src.replace(/\r/g, "").replace(/^---\n[\s\S]*?\n---\n/, ""), macros).split(/^(?=#{1,2} )/m)) {
    const m = /^#{1,2} (.*)\n?([\s\S]*)$/.exec(p);
    if (!m) continue;
    const body = m[2].replace(/^#{3,} /gm, "").replace(/^> ?/gm, "").replace(/!\[([^\]]*)\]\([^)]*\)(\{[^}]*\})?/g, "$1").replace(/\*\*([^*]+)\*\*/g, "$1").replace(/\n{3,}/g, "\n\n").trim();
    parts.push({ title: m[1].trim(), key: letters(m[1].replace(/^(?:문제|Problem|예제|Example)\s+[\d.]+\s*/, "")), body });
  }
  const pairs = match(parts, doc.sections);
  for (const [sec, list] of pairs) sec.text = list.map((p) => `${p.title}\n\n${p.body}`).join("\n\n");
  return { ...doc, tex: pairs.length > 0, ...(pairs.length < parts.length * .8 && { source: parts.map((p) => `${p.title}\n\n${p.body}`).join("\n\n") }) };
}
