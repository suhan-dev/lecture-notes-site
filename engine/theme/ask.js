// The question window beside a page. The page's script tag says which text belongs to it: data-text="text.json" (build.mjs writes it).
// Everything else is loaded when the window is first opened.
(function () {
  "use strict";
  const me = document.currentScript, btn = document.querySelector(".ask-btn");
  if (!btn) return;
  // a PDF viewer has several documents on one page and says itself which one is open (pages.js)
  const pdf = window.PAGES, KO = !!pdf || document.documentElement.lang !== "en";
  let SOURCE, PAGE, KEEP;
  const locate = () => { SOURCE = pdf ? pdf.text() : new URL(me.dataset.text, location.href).pathname; PAGE = pdf ? pdf.page() : location.pathname; KEEP = "ask." + PAGE; };
  locate();
  const W = KO ? {
    title: "질문", list: "지난 대화", fresh: "새 대화", close: "닫기", send: "보내기", stop: "멈추기", put: "이 부분에 대해 질문하기", at: (s) => `${s}을 보며`, start: "처음", drop: "고른 부분 빼기",
    wait: "읽고 생각하는 중", cut: "답이 길어 여기서 끊겼습니다.", none: "아직 대화가 없습니다.", del: "지우기", sure: "정말 지우기", more: "앞의 대화 보기", use: (i, o, c) => `입력 ${i} 토큰, 출력 ${o} 토큰, 약 ${c}`,
    empty: "읽는 곳의 내용과 함께 질문을 보냅니다. 글을 먼저 고르면 그 부분을 묻습니다.", settings: "설정",
    err: { key: "쓸 수 있는 API 키가 없습니다. 설정에서 키를 넣으세요.", limit: "오늘 쓸 수 있는 질문을 다 썼습니다. 설정에서 자기 키를 넣으면 계속 물을 수 있습니다.", "refused-key": "모델 회사가 이 키를 받지 않습니다. 설정에서 키를 다시 넣으세요.",
      money: "키의 잔액이나 한도가 부족합니다. 키를 만든 곳에서 확인하세요.", rate: "요청이 몰렸습니다. 1분 뒤에 다시 보내세요.", busy: "모델 서버가 답하지 않습니다. 잠시 뒤에 다시 보내세요.",
      region: "Cloudflare 서버의 위치 때문에 모델 회사가 요청을 거절했습니다. 다시 보내거나 다른 모델을 고르세요.", refusal: "모델이 이 질문에 답하지 않았습니다. 질문을 바꾸어 보세요.", net: "연결이 끊겼습니다. 다시 보내세요.", other: "답을 받지 못했습니다. 다시 보내거나 설정에서 다른 모델을 고르세요." },
  } : {
    title: "Ask", list: "Past questions", fresh: "New", close: "Close", send: "Send", stop: "Stop", put: "Ask about this part", at: (s) => `Reading ${s}`, start: "the start", drop: "Remove the selected text",
    wait: "Reading and thinking", cut: "The answer was too long and stops here.", none: "No questions yet.", del: "Delete", sure: "Delete for good", more: "Show earlier questions", use: (i, o, c) => `${i} tokens in, ${o} out, about ${c}`,
    empty: "Your question goes out with the part you are reading. Select some text first to ask about it.", settings: "Settings",
    err: { key: "There is no API key to use. Add one in the settings.", limit: "You have used today's questions. Add your own key in the settings to go on.", "refused-key": "The provider does not accept this key. Enter it again in the settings.",
      money: "The key is out of credit or over its limit. Check it where you made it.", rate: "Too many requests. Send it again in a minute.", busy: "The model does not answer. Send it again in a moment.",
      region: "The provider refused because of where the Cloudflare server stands. Send it again or choose another model.", refusal: "The model did not answer this question. Try to ask it differently.", net: "The connection broke. Send it again.", other: "No answer came. Send it again or choose another model in the settings." },
  };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; if (tag === "button") e.type = "button"; return e; };
  const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* private window */ } } };
  let spot = null, box, log, form, input, go, context, quote, model, head, text = null, md = null, chat = null, picked = "", busy = null, prices = {};

  /* ---------- answers: Markdown and formulas; no HTML, links or pictures from a model ---------- */
  function markdown() {
    const m = window.markdownit({ html: false, linkify: false }).disable(["link", "image", "autolink"]);
    const tex = (s, display) => { try { return window.katex.renderToString(s, { displayMode: display, throwOnError: true, strict: "ignore", trust: false, macros: Object.assign({}, window.MACROS) }); } catch { return `<code>${m.utils.escapeHtml(s)}</code>`; } };
    m.inline.ruler.before("escape", "math", (st, silent) => {
      const hit = /^(?:\$\$([\s\S]+?)\$\$|\$(?!\s)((?:\\.|[^$\\])+?)\$(?!\d)|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\))/.exec(st.src.slice(st.pos));
      if (!hit) return false;
      if (!silent) { const t = st.push("math", "", 0); t.meta = !!(hit[1] || hit[3]); t.content = hit[1] || hit[2] || hit[3] || hit[4]; }
      st.pos += hit[0].length;
      return true;
    });
    m.renderer.rules.math = (t, i) => (t[i].meta ? `<span class="ask-eq">${tex(t[i].content.trim(), true)}</span>` : tex(t[i].content, false));
    return m;
  }
  // "1.2절", "(1.3)", "정리 1.1": a link when that number stands on this page
  const REF = /(\(\d+(?:\.\d+)*[a-z]?\)|(?:정의|정리|명제|보조정리|따름정리|예제|문제|연습문제|그림|표|공준|Definition|Theorem|Proposition|Lemma|Corollary|Example|Problem|Exercise|Figure|Table|Section) \d+(?:\.\d+)*|\d+(?:\.\d+)*(?=절))/;
  function link(root) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement.closest(".katex,code,a") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) }), nodes = [];
    while (walk.nextNode()) nodes.push(walk.currentNode);
    for (const n of nodes) {
      const parts = n.data.split(REF);
      if (parts.length < 2) continue;
      n.replaceWith(...parts.map((p, i) => {
        const id = i % 2 ? text.refs[p.replace(/^Section /, "")] : undefined;
        if (id === undefined) return p;
        const a = el("a", "", p); a.href = pdf ? "#page=" + (Math.floor(id) + 1) : "#" + id; if (pdf) a.onclick = (e) => { e.preventDefault(); pdf.go(id); }; return a;
      }));
    }
  }
  function words(node, s) { node.textContent = s; if (s && md) node.innerHTML = md.renderInline(s); } // selected text, with its formulas
  function draw(node, s) { node.innerHTML = md.render(s); link(node); }

  /* ---------- where the reader is ---------- */
  function here(picking) {
    if (pdf) return pdf.here(text.sections, picking);
    const r = picking && getSelection().rangeCount && getSelection().getRangeAt(0).getBoundingClientRect(), y = r ? r.top + 4 : innerHeight * .35;
    let s = text.sections[0];
    for (const x of text.sections) { const h = x.id && document.getElementById(x.id); if (h && h.getBoundingClientRect().top <= y) s = x; }
    return s;
  }
  function take() { // the selected text, with formulas as they were written
    if (pdf) return pdf.take().slice(0, 3000);
    const sel = getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount || (box && box.contains(sel.anchorNode)) || !sel.anchorNode.parentElement?.closest("main,article,.doc")) return "";
    const d = sel.getRangeAt(0).cloneContents();
    d.querySelectorAll("details:not([open])>:not(summary)").forEach((n) => n.remove());
    d.querySelectorAll(".katex").forEach((k) => { const a = k.querySelector("annotation"); k.replaceWith(a ? ` $${a.textContent}$ ` : k.textContent); });
    return d.textContent.replace(/\s+/g, " ").trim().slice(0, 3000);
  }
  function pick(s) { if (s) { picked = s; spot = text ? here(true) : null; } }
  function place() {
    if (!box) return;
    quote.hidden = !picked; words(quote.firstChild, picked);
    if (!text) return;
    const s = (picked && spot) || here();
    context.textContent = W.at(s.num ? (KO ? `${s.num}절` : `Section ${s.num}`) : s.title || W.start);
  }

  /* ---------- the window ---------- */
  function make() {
    box = el("section", "ask"); box.setAttribute("aria-label", W.title); box.hidden = true; box.lang = KO ? "ko" : "en";
    head = el("header"); log = el("div", "ask-log"); log.tabIndex = -1; form = el("form");
    const list = el("button", "", W.list), fresh = el("button", "", W.fresh), close = el("button", "", W.close);
    head.append(list, fresh, close);
    quote = el("p", "ask-quote"); quote.append(el("span"), el("button", "", "×")); quote.lastChild.setAttribute("aria-label", W.drop); quote.hidden = true;
    input = el("textarea"); input.rows = 1; input.placeholder = W.put; input.setAttribute("aria-label", W.put);
    go = el("button", "ask-go", W.send); go.type = "submit";
    const foot = el("p", "ask-foot"); context = el("span"); model = el("a"); model.href = "/settings/#ai"; foot.append(context, model);
    const row = el("div", "ask-row"); row.append(input, go);
    form.append(quote, row, foot); box.append(head, log, form); document.body.append(box);
    close.onclick = () => open(false);
    fresh.onclick = () => { stop(); chat = null; store.set(KEEP, ""); picked = ""; welcome(); place(); input.focus(); };
    list.onclick = history;
    quote.lastChild.onclick = () => { picked = ""; place(); };
    input.addEventListener("input", grow);
    input.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing && matchMedia("(hover:hover)").matches) { e.preventDefault(); form.requestSubmit(); } });
    form.addEventListener("submit", (e) => { e.preventDefault(); busy ? stop() : ask(input.value.trim()); });
    log.addEventListener("click", (e) => { if (e.target.closest("a[href^='#']") && phone()) open(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !box.hidden) open(false); });
    document.addEventListener("selectionchange", () => { const s = !box.hidden && take(); if (s) { pick(s); place(); } });
    addEventListener("scroll", () => { if (!box.hidden) place(); }, { passive: true });
    if (window.visualViewport) visualViewport.addEventListener("resize", fit), visualViewport.addEventListener("scroll", fit);
  }
  const phone = () => matchMedia("(max-width:760px)").matches;
  function fit() { // above the keyboard of a phone
    const v = window.visualViewport;
    box.style.height = v && phone() ? v.height + "px" : ""; box.style.top = v && phone() ? v.offsetTop + "px" : "";
  }
  function grow() { input.style.height = "auto"; const h = input.scrollHeight + 2; input.style.height = Math.min(h, 180) + "px"; input.style.overflowY = h > 180 ? "auto" : "hidden"; }
  function welcome() { log.replaceChildren(el("p", "ask-none", W.empty)); }
  const js = (src) => new Promise((ok, no) => { const s = el("script"); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
  const css = (href) => new Promise((ok) => { const l = el("link"); l.rel = "stylesheet"; l.href = href; l.onload = l.onerror = ok; document.head.append(l); });
  const json = async (url, method, body) => { const r = await fetch(url, { method: method || "GET", headers: body ? { "Content-Type": "application/json" } : {}, body: body && JSON.stringify(body) }); if (r.status === 401) location.reload(); if (!r.ok) throw r; return r.json(); };
  let ready = null;
  const load = () => (ready ||= (async () => { // the window opens at once; this follows
    if (!document.querySelector("link[href*='katex.min.css']")) css("/katex/katex.min.css");
    const [t] = await Promise.all([json(SOURCE), js("/lib/markdown-it.min.js"), js("/lib/katex.min.js"), js("/lib/macros.js")]);
    text = t; md = markdown(); if (picked) spot = here(true); place();
    json("/api/ai").then((s) => { prices = Object.fromEntries(s.models.map((x) => [x.name, x.price])); const m = s.models.find((x) => x.id === s.model); model.textContent = m ? m.name + (s.left === null || s.own[m.provider] ? "" : `, ${s.left}/${s.daily}`) : W.settings; if (!m) note("key"); }).catch(() => {});
    const id = store.get(KEEP);
    if (id) await show(id).catch(() => store.set(KEEP, ""));
  })().catch((e) => { ready = null; throw e; }));
  // the viewer has opened another document or language
  async function moved() {
    const was = [SOURCE, PAGE]; locate();
    if (!box || was[0] === SOURCE) return;
    stop();
    try { text = await json(SOURCE); } catch { return open(false); }
    if (was[1] !== PAGE) { chat = null; picked = ""; welcome(); const id = store.get(KEEP); if (id) await show(id).catch(() => store.set(KEEP, "")); }
    place();
  }
  if (pdf) addEventListener("pdf-open", moved);
  function open(on) {
    if (on) { if (!box) { make(); welcome(); } pick(take()); load().catch(() => note("net")); }
    box.hidden = !on; document.body.classList.toggle("asking", on); btn.setAttribute("aria-expanded", on); store.set("ask.open", on && !phone() ? "1" : "");
    if (pdf) dispatchEvent(new Event("resize"));
    if (on) { fit(); place(); input.focus({ preventScroll: true }); log.scrollTop = log.scrollHeight; } else btn.focus({ preventScroll: true });
  }

  /* ---------- a conversation ---------- */
  function turn(q, sel) { const d = el("div", "ask-q"); if (sel) { const b = el("blockquote"); words(b, sel); d.append(b); } d.append(el("p", "", q)); const a = el("div", "ask-a"); log.querySelector(".ask-none")?.remove(); log.append(d, a); return a; }
  function note(kind) { const p = el("p", "ask-note", W.err[kind] || W.err.other); if (/key|limit|money|other|region|model/.test(kind)) { const a = el("a", "", W.settings); a.href = "/settings/#ai"; p.append(" ", a); } log.append(p); log.scrollTop = log.scrollHeight; }
  async function show(id) {
    const c = await json("/api/chats?id=" + encodeURIComponent(id));
    if (c.page !== PAGE) { store.set("ask." + c.page, id); store.set("ask.open", "1"); location.assign(/^\/(?![/\\])/.test(c.page) ? c.page : "/"); return; }
    chat = id; store.set(KEEP, id); log.replaceChildren();
    const turns = [];
    for (const m of c.messages) if (m.role === "user") turns.push([m]); else turns.at(-1)?.push(m);
    const add = (list) => list.forEach(([q, ...rest]) => { const a = turn(q.text, q.selection); for (const m of rest) { draw(a, m.text); if (m.use) a.append(el("p", "ask-use", m.use)); } });
    const early = turns.splice(0, Math.max(turns.length - 5, 0)); // drawing formulas takes time: the last five first
    add(turns);
    if (early.length) {
      const b = el("button", "", W.more);
      b.onclick = () => { b.remove(); const now = [...log.childNodes], h = log.scrollHeight; add(early); log.append(...now); log.scrollTop = log.scrollHeight - h; };
      log.prepend(b);
    }
    log.scrollTop = log.scrollHeight;
  }
  async function history() {
    stop();
    const ul = el("ul", "ask-list"), items = (await json("/api/chats").catch(() => ({ chats: [] }))).chats;
    log.replaceChildren(items.length ? ul : el("p", "ask-none", W.none));
    for (const c of items) {
      const li = el("li"), b = el("button"), x = el("button", "ask-del", W.del), d = new Date(c.at);
      b.append(el("span", "", c.title), el("small", "", `${c.place}, ${d.getMonth() + 1}/${d.getDate()}`));
      b.onclick = () => show(c.id).catch(() => note("net"));
      x.onclick = async () => {
        if (!x.dataset.sure) { x.dataset.sure = "1"; x.textContent = W.sure; setTimeout(() => { delete x.dataset.sure; x.textContent = W.del; }, 4000); return; }
        await json("/api/chats", "DELETE", { id: c.id }).then(() => { li.remove(); if (chat === c.id) { chat = null; store.set(KEEP, ""); } if (!ul.children.length) log.replaceChildren(el("p", "ask-none", W.none)); }, () => note("net"));
      };
      li.append(b, x); ul.append(li);
    }
  }
  function stop() { if (busy) busy.abort(); }
  async function ask(q) {
    if (!q) return input.focus();
    try { await load(); } catch { return note("net"); }
    if (log.querySelector(".ask-list")) { if (chat) await show(chat).catch(() => { chat = null; }); if (!chat) log.replaceChildren(); }
    log.querySelectorAll(".ask-note").forEach((n) => n.remove());
    const sel = picked, a = turn(q, sel), mine = (busy = new AbortController());
    a.append(el("p", "ask-wait", W.wait)); input.value = ""; grow(); go.textContent = W.stop; log.scrollTop = log.scrollHeight;
    let all = "", err = "", cut = false, done = false, saved = false, drawn = 0, name = "", used = { in: 0, out: 0, cost: 0 };
    const paint = (last) => { if (!last && performance.now() - drawn < 90) return; drawn = performance.now(); const low = log.scrollHeight - log.scrollTop - log.clientHeight < 60; draw(a, all); if (low) log.scrollTop = log.scrollHeight; };
    const count = (u) => { // cached tokens are cheaper, writing them to Anthropic's cache costs a quarter more
      const p = prices[name] || [0, 0, 0], cached = u.cache_read_input_tokens ?? used.cached ?? 0, wrote = u.cache_creation_input_tokens ?? used.wrote ?? 0, plain = u.input_tokens ?? used.plain ?? 0;
      const kept = u.input_tokens_details?.cached_tokens || 0; // OpenAI counts them among the input tokens
      used = { cached, wrote, plain, in: plain + cached + wrote, out: u.output_tokens ?? used.out, cost: ((plain - kept) * p[0] + kept * p[2] + cached * p[2] + wrote * p[0] * 1.25 + (u.output_tokens ?? used.out) * p[1]) / 1e6 };
    };
    try {
      const r = await fetch("/api/ask", { method: "POST", signal: mine.signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chat, source: SOURCE, page: PAGE, section: ((sel && spot) || here()).id, selection: sel, question: q }) });
      if (r.status === 401) return void location.reload();
      if (!r.ok) throw (await r.json().catch(() => ({}))).error || "other";
      saved = true; name = r.headers.get("X-Model"); chat = r.headers.get("X-Chat"); store.set(KEEP, chat); picked = ""; place();
      const read = r.body.pipeThrough(new TextDecoderStream()).getReader();
      for (let rest = ""; ;) {
        const { value, done: end } = await read.read();
        if (end) break;
        const lines = (rest + value).split("\n"); rest = lines.pop();
        for (const l of lines) {
          if (!l.startsWith("data:")) continue;
          let d; try { d = JSON.parse(l.slice(5)); } catch { continue; }
          // Anthropic's events, then OpenAI's
          const u = d.message?.usage || d.usage || d.response?.usage;
          if (u) count(u);
          if (d.type === "content_block_delta") { if (d.delta.type === "text_delta") all += d.delta.text; }
          else if (d.type === "message_delta") { if (d.delta?.stop_reason === "refusal") err = "refusal"; if (d.delta?.stop_reason === "max_tokens") cut = true; }
          else if (d.type === "message_stop" || d.type === "response.completed") done = true;
          else if (d.type === "response.output_text.delta" || d.type === "response.refusal.delta") all += d.delta;
          else if (d.type === "response.incomplete") cut = done = true;
          else if (d.type === "error" || d.type === "response.failed") err = "busy";
        }
        if (all) paint(false);
      }
      if (!done && !err) err = "net";
    } catch (e) { err = e?.name === "AbortError" ? "" : typeof e === "string" ? e : "net"; }
    if (all) { paint(true); if (cut) a.append(el("p", "ask-cut", W.cut));
      const use = used.in ? W.use(used.in.toLocaleString(), used.out.toLocaleString(), "$" + (used.cost < .01 ? used.cost.toFixed(4) : used.cost.toFixed(3))) : "";
      if (use) a.append(el("p", "ask-use", use));
      json("/api/chats", "POST", { id: chat, answer: all, use }).catch(() => {});
    } else a.replaceChildren();
    if (err) { if (!saved) { a.previousSibling.remove(); a.remove(); if (!input.value) { input.value = q; grow(); } } note(err); }
    if (busy === mine) busy = null;
    go.textContent = W.send;
  }

  btn.addEventListener("pointerdown", (e) => { const s = take(); if (s) { pick(s); e.preventDefault(); } });
  btn.addEventListener("click", () => open(!box || box.hidden));
  if (store.get("ask.open")) { if (phone()) store.set("ask.open", ""); if (!pdf || pdf.ready()) open(true); else addEventListener("pdf-open", () => open(true), { once: true }); }
})();
