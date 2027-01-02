// Notes page: the section being read, the place kept for next time, the contents sheet on phones, language switch.
(function () {
  "use strict";
  var doc = document.querySelector(".doc"), toc = document.getElementById("toc");
  if (!doc || !toc) return;
  var heads = [], links = {};
  [].forEach.call(toc.querySelectorAll("a"), function (a) { var id = a.getAttribute("href").slice(1), h = document.getElementById(id); links[id] = a; if (h) heads.push(h); });

  // solutions: out of the page until their button is pressed (md.mjs); which ones are open is kept for both languages of a page
  // names that keep.js sends along with the account: "2027-1.qm1.3.sol" which solutions are open, "2027-1.qm1.3.pos" the place
  var NAME = function (p) { return p.replace(/^\/|\/$/g, "").replace(/\//g, "."); }, SHOWN = NAME(location.pathname.replace(/\/(ko|en)\//, "/")) + ".sol", sols = [].slice.call(doc.querySelectorAll(".blk.solution")), all = document.querySelector(".sol-all");
  function show(s, on) {
    var body = s.querySelector(".sol-body");
    if (on === !!body) return;
    if (on) { body = document.createElement("div"); body.className = "sol-body"; body.id = s.id + "-text"; body.append(s.querySelector("template").content.cloneNode(true)); s.append(body); }
    else body.remove();
    s.classList.toggle("open", on);
    s.querySelector(".sol").setAttribute("aria-expanded", on);
    cutAll();
  }
  function shown() { return sols.filter(function (s) { return s.classList.contains("open"); }); }
  function remember() {
    var ids = shown().map(function (s) { return s.id; });
    try { if (ids.length) localStorage.setItem(SHOWN, ids.join(" ")); else localStorage.removeItem(SHOWN); } catch (e) { /* private window */ }
    if (all) all.setAttribute("aria-expanded", ids.length === sols.length);
  }
  sols.forEach(function (s) { s.querySelector(".sol").addEventListener("click", function () { show(s, !s.classList.contains("open")); remember(); }); });
  if (all) all.addEventListener("click", function () { var on = shown().length < sols.length; sols.forEach(function (s) { show(s, on); }); remember(); });
  var KEY = NAME(location.pathname) + ".pos", lang = document.querySelector("a[data-lang]"), langHref = lang && lang.getAttribute("href");
  var cur = null, timer = 0;
  function here() {
    var y = 96, h = null;
    for (var i = 0; i < heads.length && heads[i].getBoundingClientRect().top <= y; i++) h = heads[i];
    return h;
  }
  function mark() {
    var h = here(), id = h ? h.id : "";
    if (id !== cur) {
      if (links[cur]) links[cur].classList.remove("on");
      [].forEach.call(toc.querySelectorAll("li.open"), function (li) { li.classList.remove("open"); });
      cur = id;
      var a = links[id];
      if (a) {
        a.classList.add("on");
        for (var li = a.closest("li"); li; li = li.parentElement.closest("li")) li.classList.add("open");
      }
      if (lang) lang.setAttribute("href", langHref + (id ? "#" + id : ""));
    }
    clearTimeout(timer);
    timer = setTimeout(function () {
      try {
        if (h) localStorage.setItem(KEY, JSON.stringify([h.id, Math.round(-h.getBoundingClientRect().top)]));
        else localStorage.removeItem(KEY);
      } catch (e) { /* private window */ }
    }, 300);
  }
  // open where the reader stopped, unless the address names a place or the browser restored one itself
  try { (localStorage.getItem(SHOWN) || "").split(" ").forEach(function (id) { var s = document.getElementById(id); if (s && sols.indexOf(s) >= 0) show(s, true); }); } catch (e) { /* nothing kept */ }
  if (all) all.setAttribute("aria-expanded", sols.length > 0 && shown().length === sols.length);
  function left(go) { try { var at = JSON.parse(localStorage.getItem(KEY) || "null"), el = at && document.getElementById(at[0]); if (el) go(function () { window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY + at[1]); }); } catch (e) { /* nothing kept */ } }
  if (!location.hash && !window.scrollY) left(function (go) { document.fonts.ready.then(function () { if (window.scrollY < 4) go(); }); });
  // another device read on: move along (keep.js)
  window.keepLive = true;
  window.addEventListener("keep:moved", function (e) { if (e.detail && e.detail.live && e.detail.keys.indexOf(KEY) >= 0) left(function (go) { go(); }); });

  // a formula wider than the column fades at the right until it is scrolled to its end
  function cut(b) { b.classList.toggle("cut", b.scrollWidth - b.clientWidth - b.scrollLeft > 2); }
  function cutAll() { [].forEach.call(doc.querySelectorAll(".eq-m"), cut); }
  doc.addEventListener("scroll", function (e) { if (e.target.classList && e.target.classList.contains("eq-m")) cut(e.target); }, { passive: true, capture: true });
  window.addEventListener("resize", cutAll);
  document.fonts.ready.then(cutAll);

  // a link into a closed solution opens it; paper shows every solution, and the screen is as before when it is printed
  function reveal() {
    var id = location.hash && decodeURIComponent(location.hash.slice(1));
    if (!id || document.getElementById(id)) return;
    sols.some(function (s) { if (!s.querySelector("template").content.getElementById(id)) return false; show(s, true); remember(); document.getElementById(id).scrollIntoView(); return true; });
  }
  window.addEventListener("hashchange", reveal);
  reveal();
  var closed = [];
  window.addEventListener("beforeprint", function () { closed = sols.filter(function (s) { return !s.classList.contains("open"); }); closed.forEach(function (s) { show(s, true); }); });
  window.addEventListener("afterprint", function () { closed.forEach(function (s) { show(s, false); }); closed = []; });

  var btn = document.querySelector(".toc-btn"), scrim = document.querySelector(".scrim");
  function sheet(on) { toc.classList.toggle("show", on); scrim.hidden = !on; btn.setAttribute("aria-expanded", on); }
  if (btn) btn.addEventListener("click", function () { sheet(!toc.classList.contains("show")); }); // homework without an answer has no contents
  if (btn) scrim.addEventListener("click", function () { sheet(false); });
  toc.addEventListener("click", function (e) { if (e.target.closest("a")) sheet(false); });
  document.addEventListener("keydown", function (e) { if (btn && e.key === "Escape") sheet(false); });

  window.addEventListener("scroll", mark, { passive: true });
  mark();
})();
