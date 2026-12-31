// Words over the pages of a PDF viewer. The viewer draws each page as a picture; this lays the PDF's own text over it, invisible,
// so that it can be selected, copied and searched, and tells the question window (ask.js) where the reader is.
// Loaded between pdf.js and the viewer's script. Beside x.pdf stands text/x.json (engine/build.mjs): sections with their places and,
// where the LaTeX source is known, their text with the formulas as written. Copying takes the words from there.
(function () {
  "use strict";
  const lib = window.pdfjsLib, me = document.currentScript;
  if (!lib) return;
  let doc = null, file = "";
  window.pdfjsLib = Object.create(lib, { getDocument: { value(src) {
    const task = lib.getDocument(src), url = typeof src === "string" ? src : src && src.url;
    task.promise.then((d) => { doc = d; file = url ? new URL(url, location.href).pathname : ""; dispatchEvent(new Event("pdf-open")); }, () => {});
    return task;
  } } });

  const css = document.createElement("style");
  css.textContent = `
.textLayer{position:absolute; inset:0; z-index:1; overflow:hidden; opacity:.3; line-height:1; text-align:initial; text-size-adjust:none; -webkit-text-size-adjust:none; forced-color-adjust:none}
.textLayer :is(span,br){position:absolute; color:transparent; white-space:pre; cursor:text; transform-origin:0 0; pointer-events:auto}
.textLayer .covered{display:none}
.textLayer ::selection{background:#0071e3}
.textLayer br::selection{background:transparent}
.textLayer .rest{display:block; position:absolute; z-index:-1; inset:100% 0 0; cursor:default; user-select:none; -webkit-user-select:none}
.textLayer.choosing .rest{inset:0}
.page .veil,.page button{user-select:none; -webkit-user-select:none}
:root{--paper:#fff; --ink:#1b1d20; --ink3:#6e6e73; --c:#0071e3; --sep:rgba(0,0,0,.18)}
@media (prefers-color-scheme:dark){:root{--paper:#1c1c1e; --ink:#e7e9ec; --ink3:#98989d; --c:#2997ff; --sep:rgba(255,255,255,.2)}}
#right .ask-btn{flex:none; appearance:none; margin:0; padding:6px 4px; border:0; background:none; color:var(--c); font:inherit; font-size:13px; font-weight:600; line-height:1; white-space:nowrap; cursor:pointer}
@media (max-width:420px){#pageind{display:none}}`;
  document.head.append(css);
  if (me.dataset.ask) { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = me.dataset.ask; document.head.append(l); }

  /* ---------- the layer ---------- */
  const sizes = new ResizeObserver((list) => { for (const { target } of list) fit(target); });
  const fit = (page) => { const t = page.querySelector(".textLayer"); if (t && page.clientWidth) t.style.setProperty("--scale-factor", page.clientWidth / t.dataset.w); };
  async function lay(page) {
    const mine = doc, n = +page.dataset.page;
    if (!mine || page.dataset.words) return;
    page.dataset.words = "1";
    try {
      const p = await mine.getPage(n), view = p.getViewport({ scale: 1 }), box = document.createElement("div");
      box.className = "textLayer"; box.dataset.w = view.width; box.lang = document.documentElement.lang;
      box.style.setProperty("--scale-factor", page.clientWidth / view.width);
      await lib.renderTextLayer({ textContentSource: p.streamTextContent(), container: box, viewport: view }).promise;
      if (mine !== doc || !page.isConnected) return;
      const rest = document.createElement("div"); rest.className = "rest"; box.append(rest);
      const pic = page.querySelector("img,canvas");
      pic ? pic.after(box) : page.prepend(box);
      sizes.observe(page); cover(page);
    } catch { delete page.dataset.words; }
  }
  // what lies on top of the picture (a closed solution) takes its words out of reach
  function cover(page) {
    const box = page.querySelector(".textLayer");
    if (!box) return;
    const lids = [...page.children].filter((e) => e !== box && !/^(IMG|CANVAS)$/.test(e.tagName) && getComputedStyle(e).display !== "none").map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.height);
    for (const s of box.querySelectorAll("span")) {
      if (!lids.length) { s.classList.remove("covered"); continue; }
      s.classList.remove("covered");
      const r = s.getBoundingClientRect(), y = (r.top + r.bottom) / 2;
      if (lids.some((l) => y > l.top && y < l.bottom && r.right > l.left && r.left < l.right)) s.classList.add("covered");
    }
  }
  function start() {
    const viewer = document.getElementById("viewer"), right = document.getElementById("right");
    if (me.dataset.ask && right) {
      const b = document.createElement("button"); b.type = "button"; b.className = "ask-btn"; b.textContent = "질문"; b.setAttribute("aria-expanded", "false");
      right.prepend(b);
    }
    if (!viewer) return;
    new MutationObserver((list) => {
      const pages = new Set();
      for (const m of list) { const p = m.target.nodeType === 1 && !m.target.closest(".textLayer") && m.target.closest(".page"); if (p) pages.add(p); }
      for (const p of pages) if (p.classList.contains("has-img")) p.querySelector(".textLayer") ? cover(p) : lay(p);
    }).observe(viewer, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "hidden", "style"] });
    // a drag through an empty place must not jump to the end of the page
    viewer.addEventListener("pointerdown", (e) => { const t = e.target.closest?.(".textLayer"); if (t && e.pointerType === "mouse") t.classList.add("choosing"); });
    addEventListener("pointerup", () => document.querySelectorAll(".choosing").forEach((t) => t.classList.remove("choosing")));
  }
  start();

  /* ---------- from the selection back to words ---------- */
  const chosen = () => { const s = getSelection(); return s && !s.isCollapsed && s.rangeCount && [s.anchorNode, s.focusNode].some((n) => (n.nodeType === 1 ? n : n.parentElement)?.closest(".page")) ? s : null; };
  function lines(sel) {
    const r = sel.getRangeAt(0), out = [];
    for (const box of document.querySelectorAll(".textLayer")) {
      if (!r.intersectsNode(box)) continue;
      let line = null;
      for (const e of box.children) {
        if (e.tagName === "BR") { line = null; continue; }
        if (e.tagName !== "SPAN" || e.classList.contains("covered") || !r.intersectsNode(e) || !e.firstChild) continue;
        const t = e.firstChild, a = r.startContainer === t ? r.startOffset : 0, b = r.endContainer === t ? r.endOffset : t.length;
        const s = t.data.slice(a, b), q = e.getBoundingClientRect();
        if (!s) continue;
        if (!line) out.push(line = { s: "", l: q.left, r: q.right, t: q.top, h: q.height, page: box });
        else if (q.left - line.r > q.height * .3 && !/\s$/.test(line.s) && !/^\s/.test(s)) line.s += " ";
        line.s += s; line.r = Math.max(line.r, q.right); line.h = Math.max(line.h, q.height);
      }
    }
    return out.filter((l) => l.s.trim());
  }
  function flow(list) { // lines → paragraphs
    let out = "";
    list.forEach((b, i) => {
      const a = list[i - 1], s = b.s.trim();
      if (!a) { out = s; return; }
      const full = a.page.getBoundingClientRect(), short = a.r < full.right - full.width * .2, far = a.page === b.page && Math.abs(b.t - a.t) > 2.2 * Math.max(a.h, b.h);
      if (short || far || /^(?:[•▶–]|\(?\w{1,2}[.)]\s)/.test(s)) out += "\n" + s;
      else if (/[a-z]-$/.test(out) && /^[a-z]/.test(s)) out = out.slice(0, -1) + s;
      else out += " " + s;
    });
    return out;
  }

  /* ---------- the same words in the source, with the formulas as LaTeX ---------- */
  const texts = new Map();
  const textOf = () => file.replace(/[^/]*$/, (f) => "text/" + f.replace(/\.pdf$/i, "") + ".json");
  const load = () => { const u = textOf(); if (file && !texts.has(u)) { texts.set(u, null); fetch(u).then((r) => (r.ok ? r.json() : null)).then((d) => texts.set(u, d), () => {}); } };
  const FN = /^(?:sin|cos|tan|cot|sec|exp|log|lim|max|min|det|sinh|cosh|tanh|arg|sup|inf|mod)$/;
  const words = (s) => [...s.matchAll(/[가-힣]|[A-Za-z]{3,}/g)].map((m) => ({ w: m[0].toLowerCase(), a: m.index, b: m.index + m[0].length })).filter((x) => !FN.test(x.w));
  function index(d) {
    if (d.index) return d.index;
    const text = d.source || d.sections.map((s) => s.text).join("\n\n"), math = [...text.matchAll(/\$\$[\s\S]+?\$\$|\$[^$]+\$/g)].map((m) => ({ a: m.index, b: m.index + m[0].length, s: m[0] }));
    let blank = "", at = 0;
    for (const m of math) { blank += text.slice(at, m.a) + "_".repeat(m.b - m.a); at = m.b; }
    return (d.index = { text, math, words: words(blank + text.slice(at)) });
  }
  const same = (T, i, S, j, k) => { for (let n = 0; n < k; n++) if (!T[i + n] || T[i + n].w !== S[j + n].w) return false; return true; };
  const GREEK = "alpha α beta β gamma γ delta δ epsilon ε varepsilon ε zeta ζ eta η theta θ kappa κ lambda λ mu μ nu ν xi ξ pi π rho ρ sigma σ tau τ phi φ varphi φ chi χ psi ψ omega ω Gamma Γ Delta Δ Theta Θ Lambda Λ Xi Ξ Pi Π Sigma Σ Phi Φ Psi Ψ Omega Ω hbar ℏ partial ∂ infty ∞ nabla ∇ int ∫ sum ∑ to → sin sin cos cos tan tan exp exp ln ln log log".split(" ").reduce((o, x, i, l) => (i % 2 ? o : Object.assign(o, { [x]: l[i + 1] })), {});
  const glyphs = (s) => [...s.normalize("NFKC").replace(/µ/g, "μ").replace(/ϵ/g, "ε").replace(/ϕ/g, "φ")].filter((c) => /[\p{L}\p{N}∂∞∇∫∑→=+]/u.test(c));
  const bare = (tex) => glyphs(tex.replace(/\\(?:begin|end)\{\w+\*?\}|\\tag\{[^}]*\}|\\(?:mathrm|text|mathbf|mathcal|operatorname)\b/g, "").replace(/\\([A-Za-z]+)/g, (_, n) => GREEK[n] || ""));
  function alike(a, b) { const n = new Map(); let hit = 0; for (const c of a) n.set(c, (n.get(c) || 0) + 1); for (const c of b) if (n.get(c)) { n.set(c, n.get(c) - 1); hit++; } return (2 * hit) / (a.length + b.length || 1); }
  function formula(raw, d) { // only a formula was chosen: the most similar one of this section
    const g = glyphs(raw.replace(/\s*\(\d+(?:\.\d+)*\)\s*$/, "")), no = /\((\d+(?:\.\d+)*[a-z]?)\)\s*$/.exec(raw);
    if (g.length < 2) return "";
    let best = "", top = .74;
    const near = here(d.sections, true), i = d.sections.indexOf(near);
    const pool = d.source ? [{ text: d.source }] : d.sections.slice(Math.max(i - 1, 0), i + 2);
    for (const s of pool) for (const [m] of s.text.matchAll(/\$\$[\s\S]+?\$\$|\$[^$]+\$/g)) {
      if (no && m.includes(`\\tag{${no[1]}}`)) return m;
      const v = alike(g, bare(m)); if (v > top) { top = v; best = m; }
    }
    return best;
  }
  function source(raw) {
    const d = texts.get(textOf());
    if (!d?.tex) return "";
    const S = words(raw), { text, math, words: T } = index(d);
    if (S.length < 4) return S.length ? "" : formula(raw, d);
    const k = Math.min(8, S.length), starts = [], ends = [];
    for (let j = 0; j < 8 && j + k <= S.length && !starts.length; j++) for (let i = 0; i < T.length; i++) if (same(T, i, S, j, k)) starts.push({ i, j });
    for (let j = 0; j < 8 && j + k <= S.length && !ends.length; j++) for (let i = 0; i < T.length; i++) if (same(T, i, S, S.length - j - k, k)) ends.push({ i: i + k - 1, j });
    let best = null;
    for (const a of starts) for (const b of ends) { const off = Math.abs(b.i - a.i + 1 + a.j + b.j - S.length); if (b.i >= a.i && off <= 6 + S.length * .3 && (!best || off < best.off)) best = { a, b, off }; }
    if (!best) return "";
    let from = T[best.a.i].a, to = T[best.b.i].b;
    const pre = raw.slice(0, S[best.a.j].a), post = raw.slice(S[S.length - 1 - best.b.j].b);
    const left = math.findLast((m) => m.b <= from), right = math.find((m) => m.a >= to);
    let head = "", tail = "";
    if (glyphs(pre).length) { if (left && /^[\s.,()[\]:;–-]*$/.test(text.slice(left.b, from))) from = left.a; else head = pre; }
    if (glyphs(post).length) { if (right && /^[\s.,()[\]:;–-]*$/.test(text.slice(to, right.a))) to = right.b; else tail = post.trimEnd(); }
    const dot = /[.,;:!?)…]+$/.exec(raw.trim()); // the mark that closes the sentence
    if (dot && !tail && text.startsWith(dot[0], to)) to += dot[0].length;
    return (head + text.slice(from, to) + tail).trim();
  }
  function take() {
    const sel = chosen();
    if (!sel) return "";
    const raw = flow(lines(sel));
    return source(raw) || raw;
  }
  document.addEventListener("selectionchange", () => { if (chosen()) load(); });
  document.addEventListener("copy", (e) => { const s = take(); if (s) { e.clipboardData.setData("text/plain", s); e.preventDefault(); } });

  /* ---------- for the question window ---------- */
  const bar = () => document.getElementById("bar")?.offsetHeight || 0;
  function here(sections, picked) { // the section at the selected words, else a third down the window
    const s = picked && chosen(), y = s ? s.getRangeAt(0).getBoundingClientRect().top + 4 : innerHeight * .35;
    let at = 0;
    for (const p of document.querySelectorAll(".page")) { const r = p.getBoundingClientRect(); if (r.top > y) break; at = +p.dataset.page - 1 + Math.min((y - r.top) / r.height, .999); }
    return sections.findLast((s) => s.pos <= at) || sections[0];
  }
  window.PAGES = {
    text: textOf, take, here,
    page: () => { const d = new URLSearchParams(location.search).get("doc"); return location.pathname + (d ? "?doc=" + encodeURIComponent(d) : ""); },
    ready: () => !!file,
    go(pos) { const p = document.querySelector(`.page[data-page="${Math.floor(pos) + 1}"]`); if (p) scrollTo(0, p.getBoundingClientRect().top + scrollY - bar() - 8 + (pos % 1) * p.offsetHeight); },
  };
})();
