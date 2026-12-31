/* Drag over a lecture and copy: the formulas come as their LaTeX, the paragraphs keep their breaks and nothing else
   comes along — no numbers of the interface, no closed solution. The question window does the same for its answers (ask.js). */
(() => {
  "use strict";
  const SKIP = "template, .eq-n, .katex-html, script, style, button, svg, [hidden]";
  const BLOCK = /^(P|DIV|SECTION|ARTICLE|HEADER|FIGURE|FIGCAPTION|ASIDE|H[1-6]|LI|UL|OL|BLOCKQUOTE|DETAILS|SUMMARY|TABLE|TR|PRE|MAIN)$/;
  /* The notes are written with this course's own commands (\ket, \dd, \vb …). They mean nothing outside this site, so what
     leaves it is written out in plain LaTeX. The same rule holds for the PDFs, where the build does it (engine/tex.mjs). */
  const group = (s, i) => { // the balanced {…} at i → [inside, end], or null
    if (s[i] !== "{") return null;
    for (let j = i, d = 0; j < s.length; j++) {
      if (s[j] === "\\") { j++; continue; }
      if (s[j] === "{") d++; else if (s[j] === "}" && --d === 0) return [s.slice(i + 1, j), j + 1];
    }
    return null;
  };
  function arg(s, i) { // one argument: a group, a command or a single character
    while (/\s/.test(s[i] || "")) i++;
    const g = group(s, i);
    if (g) return g;
    const c = /^\\(?:[A-Za-z@]+|.)/.exec(s.slice(i, i + 60));
    return c ? [c[0], i + c[0].length] : s[i] ? [s[i], i + 1] : ["", i];
  }
  function fill(body, args) { // a command and a letter must stay apart: \left\langle#1 with x' is \left\langle x', never \langlex'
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
   *  where just one thing is taken (x^\kB, \hat\kB, either half of \frac\kB\kB). the same as in engine/tex.mjs. */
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
  function expand(s, depth = 0) {
    const macros = window.MACROS;
    if (!macros || depth > 8) return s;
    let out = "", at = 0, hit = false;
    for (const re = /\\[A-Za-z@]+/g; ;) {
      const m = re.exec(s);
      if (!m) break;
      const body = Object.hasOwn(macros, m[0]) ? macros[m[0]] : undefined;
      if (body === undefined) continue;
      let end = re.lastIndex, n = Math.max(0, ...[...body.matchAll(/#(\d)/g)].map((x) => +x[1])), args = [];
      for (let i = 0; i < n; i++) { const [a, e] = arg(s, end); args.push(a); end = e; }
      let put = fill(body, args);
      put = seat((m.index - at < 400 ? out.slice(-400) : "") + s.slice(Math.max(at, m.index - 400), m.index), put);
      if (/\\[A-Za-z@]+$/.test(put) && /[A-Za-z]/.test(s[end] || "")) put += " ";
      out += s.slice(at, m.index) + put; at = re.lastIndex = end; hit = true;
    }
    out += s.slice(at);
    return hit ? expand(out, depth + 1) : out;
  }
  window.PLAIN_TEX = expand; // the question window writes out its answers the same way (ask.js)

  const texOf = (e) => expand((e.querySelector('annotation[encoding="application/x-tex"]')?.textContent || e.textContent).trim());

  function text(root) {
    const out = [];
    let now = null;
    const add = (s) => { if (s) now = (now || "") + s; };
    const flush = () => { if (now !== null) { const t = now.replace(/[\u2060\u00a0]/g, " ").replace(/[ \t\n]+/g, " ").replace(/ ([,.;:)])/g, "$1").trim(); if (t) out.push(t); } now = null; };
    (function walk(n) {
      if (n.nodeType === 3) return add(n.nodeValue);
      if (n.nodeType !== 1 && n.nodeType !== 11) return;
      if (n.nodeType === 1) {
        if (n.matches(SKIP)) return;
        if (n.matches(".eq, .ask-eq")) { // a formula on its own line, with its number
          const m = n.querySelector(".katex"), no = n.querySelector(".eq-n")?.textContent.replace(/[()\s]/g, ""), t = m ? texOf(m) : "";
          flush();
          if (t) out.push(`$$${t}${no && !/\\tag/.test(t) ? ` \\tag{${no}}` : ""}$$`);
          return;
        }
        if (n.matches(".katex")) return add(`$${texOf(n)}$`);
        if (n.matches(".hn, time, .n")) return add(` ${n.textContent} `); // a number or a date stands apart from the words beside it
        if (n.nodeName === "BR") return flush();
        if (BLOCK.test(n.nodeName)) { flush(); for (const c of n.childNodes) walk(c); flush(); return; }
      }
      for (const c of n.childNodes) walk(c);
    })(root);
    flush();
    return out.join("\n\n");
  }

  document.addEventListener("copy", (e) => {
    const s = getSelection();
    if (!s || s.isCollapsed || !s.rangeCount) return;
    const node = s.anchorNode, el = node && (node.nodeType === 1 ? node : node.parentElement);
    // the lecture itself and the answers of the question window. A PDF viewer has its own (pages.js), and what is typed stays as typed.
    if (!el || el.closest("input, textarea") || !el.closest("main, article, .doc, .ask-log")) return;
    const box = document.createElement("div");
    box.append(s.getRangeAt(0).cloneContents());
    const t = text(box);
    if (!t) return;
    e.clipboardData.setData("text/plain", t);
    e.preventDefault();
  });
})();
