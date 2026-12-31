/* The place where reading stopped, the language and the opened solutions, kept by account (/api/places), so that a phone
   and a computer carry on at the same line. The viewer keeps them in the browser's own store; this mirrors that store:
   the account's copy is read when the page opens, and what changes afterwards is sent. Nothing else of the store is touched. */
(() => {
  "use strict";
  const API = "/api/places", WAIT = 1500, TIMES = "keep.at", DUE = "keep.due", AGAIN = "keep.again";
  // our own pages, and the book viewers, which keep the place and the notes of a book in rd-<id> and rdm-<id>
  const box = window.localStorage, mine = (k) => /^[\w.-]+\.(lang|[a-z]?pos|sol|toc|marks)\d*(\.|$)/.test(k) || /^rdm?-[\w.-]+$/.test(k);
  const room = (k) => (k.startsWith("rdm-") ? 200000 : 20000); // the notes of a whole book are long (functions/api/places.js)
  const all = Storage.prototype, { setItem, removeItem } = all;
  const set = (k, v) => setItem.call(box, k, v), drop = (k) => removeItem.call(box, k), read = (k) => box.getItem(k);
  const own = (name) => { try { return JSON.parse(read(name) || "{}"); } catch { return {}; } }, times = () => own(TIMES);
  const stamp = (k, at) => { const t = times(); t[k] = at; set(TIMES, JSON.stringify(t)); };
  // what is written here and has not arrived yet, for instance without a network; sent when a page opens again
  const owe = (ks, on) => { const d = own(DUE); for (const k of ks) if (on) d[k] = 1; else delete d[k]; set(DUE, JSON.stringify(d)); };

  let waiting = new Map(), timer = 0;
  function push() {
    clearTimeout(timer); timer = 0;
    if (!waiting.size) return;
    const sent = waiting, body = new Blob([JSON.stringify({ spots: Object.fromEntries(sent) })], { type: "application/json" });
    const small = body.size < 60000; // a browser takes no more than 64 kB from a page that is closing
    waiting = new Map();
    if (small && document.visibilityState === "hidden" && navigator.sendBeacon && navigator.sendBeacon(API, body)) return; // whether it arrived shows when a page opens again
    fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: small }).then((r) => { if (!r.ok) throw r.status; owe([...sent.keys()].filter((k) => !waiting.has(k)), false); })
      .catch(() => { for (const [k, v] of sent) if (!waiting.has(k)) waiting.set(k, v); }); // goes along with the next change
  }
  function note(k, v) {
    if (!mine(k) || (v !== null && v.length > room(k))) return;
    waiting.set(k, v); stamp(k, Date.now()); owe([k], true);
    if (!timer) timer = setTimeout(push, WAIT);
  }
  // on the prototype: assigning to box.setItem stores a text called "setItem", and in some browsers does nothing else
  all.setItem = function (k, v) { if (this === box) note(String(k), String(v)); setItem.call(this, k, v); };
  all.removeItem = function (k) { if (this === box) note(String(k), null); removeItem.call(this, k); };
  drop("setItem"); drop("removeItem"); // what an earlier version left there
  addEventListener("pagehide", push);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") push(); });

  // what another computer left behind. The page has read its own store already, so it is read again when something moved.
  fetch(API, { headers: { Accept: "application/json" } }).then((r) => (r.ok ? r.json() : null)).then((d) => {
    if (!d || !d.spots) return;
    const t = times(), due = own(DUE);
    let moved = false;
    for (const k of Object.keys(due)) {
      const row = d.spots[k], here = read(k);
      if (waiting.has(k)) continue;
      if (mine(k) && here !== (row ? row.v : null) && (t[k] || 0) > (row ? row.at : 0)) waiting.set(k, here); else { owe([k], false); delete due[k]; }
    }
    if (waiting.size && !timer) timer = setTimeout(push, WAIT);
    for (const [k, row] of Object.entries(d.spots)) {
      const here = read(k);
      if (!mine(k) || here === row.v || ((here !== null || due[k]) && (t[k] || 0) >= row.at)) continue;
      set(k, row.v); stamp(k, row.at); moved = true;
    }
    // a page that can move by itself says so by cancelling this; the others are loaded once more
    if (moved && dispatchEvent(new CustomEvent("keep:moved", { cancelable: true })) && !sessionStorage.getItem(AGAIN)) { sessionStorage.setItem(AGAIN, "1"); location.reload(); }
  }).catch(() => {});
})();
