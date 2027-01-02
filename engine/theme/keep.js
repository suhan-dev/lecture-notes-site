/* The place where reading stopped, the language and the opened solutions, kept by account (/api/places), so that a phone
   and a computer carry on at the same line. The viewer keeps them in the browser's own store; this mirrors that store:
   the account's copy is read when the page opens, and what changes afterwards is sent. Nothing else of the store is touched.
   A page that can move by itself sets window.keepLive: then the account is asked again when the reader comes back to it and
   every few seconds while it is on the screen, and the device that was used last leads. */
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

  // a place counts only after the reader did something here: a page that merely opened, or followed another device, has nothing to say
  const PLACE = /\.[a-z]?pos\d*(\.|$)|^rd-(?!shelf)/;
  let waiting = new Map(), timer = 0, drift = 0, mark = 0, touched = false, stir = 0, busy = Date.now(), last = 0, back = null, pulse = 0;
  for (const e of ["wheel", "touchmove", "pointerdown", "keydown"]) addEventListener(e, () => { touched = true; stir = busy = Date.now(); }, { passive: true, capture: true });
  const clock = () => Date.now() + drift; // the server's clock, so that two devices can be compared

  function push() {
    clearTimeout(timer); timer = 0;
    if (!waiting.size) return;
    if (back && document.visibilityState !== "hidden") { timer = setTimeout(push, 300); return; } // first hear what the other device did
    const sent = waiting, body = new Blob([JSON.stringify({ spots: Object.fromEntries(sent) })], { type: "application/json" });
    const small = body.size < 60000; // a browser takes no more than 64 kB from a page that is closing
    waiting = new Map();
    if (small && document.visibilityState === "hidden" && navigator.sendBeacon && navigator.sendBeacon(API, body)) return; // whether it arrived shows when a page opens again
    fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: small }).then(async (r) => { if (!r.ok) throw r.status; const d = await r.json().catch(() => ({})), ks = [...sent.keys()].filter((k) => !waiting.has(k)); owe(ks, false); if (d.at) for (const k of ks) stamp(k, d.at); })
      .catch(() => { for (const [k, v] of sent) if (!waiting.has(k)) waiting.set(k, v); }); // goes along with the next change
  }
  function note(k, v) {
    if (!mine(k) || (v !== null && v.length > room(k)) || v === read(k) || (!touched && PLACE.test(k))) return;
    waiting.set(k, v); stamp(k, clock()); owe([k], true);
    if (!timer) timer = setTimeout(push, WAIT);
  }
  // on the prototype: assigning to box.setItem stores a text called "setItem", and in some browsers does nothing else
  all.setItem = function (k, v) { if (this === box) note(String(k), String(v)); setItem.call(this, k, v); };
  all.removeItem = function (k) { if (this === box) note(String(k), null); removeItem.call(this, k); };
  drop("setItem"); drop("removeItem"); // what an earlier version left there
  addEventListener("pagehide", push);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") push(); });

  // what another device left behind. `came`: the page has just opened or the reader has just come back to it, so the account's place
  // goes first, also before what was scrolled while the answer was on its way. Otherwise the reader is never moved while reading.
  async function ask(came, first) {
    const here0 = { from: Date.now(), t: times() };
    if (came) back = here0;
    last = Date.now();
    let d = null;
    try { const r = await fetch(API + (first || !mark ? "" : `?since=${mark - 2000}`), { headers: { Accept: "application/json" } }); d = r.ok ? await r.json() : null; } catch { /* no network: the next one */ }
    const lead = came && Date.now() - here0.from < 4000, t = lead ? here0.t : times(), due = own(DUE);
    if (back === here0) back = null;
    if (!d || !d.spots) { busy = 0; return; }
    if (d.now) drift = d.now - Date.now();
    if (!came && Date.now() - stir < 2500) return;
    if (first) {
      for (const k of Object.keys(due)) {
        const row = d.spots[k], here = read(k);
        if (waiting.has(k)) continue;
        if (mine(k) && here !== (row ? row.v : null) && (t[k] || 0) > (row ? row.at : 0)) waiting.set(k, here); else { owe([k], false); delete due[k]; }
      }
      if (waiting.size && !timer) timer = setTimeout(push, WAIT);
    }
    const moved = [];
    for (const [k, row] of Object.entries(d.spots)) {
      const here = read(k);
      mark = Math.max(mark, row.at);
      if (!mine(k) || here === row.v || ((here !== null || due[k]) && (t[k] || 0) >= row.at) || (waiting.has(k) && !lead)) continue;
      waiting.delete(k); owe([k], false);
      set(k, row.v); stamp(k, row.at); moved.push(k);
    }
    if (!moved.length) return;
    touched = false; busy = Date.now();
    // a page that can move by itself says so by cancelling this; the others are loaded once more, when they open
    if (dispatchEvent(new CustomEvent("keep:moved", { cancelable: true, detail: { keys: moved, live: !first, came } })) && first && !sessionStorage.getItem(AGAIN)) { sessionStorage.setItem(AGAIN, "1"); location.reload(); }
  }
  const beat = () => { clearTimeout(pulse); pulse = setTimeout(async () => { if (window.keepLive && document.visibilityState === "visible") await ask(false); beat(); }, Date.now() - busy < 600000 ? 5000 : 60000); };
  const again = () => { if (window.keepLive && document.visibilityState === "visible" && Date.now() - last > 1000) { busy = Date.now(); ask(true); beat(); } };
  document.addEventListener("visibilitychange", again);
  for (const e of ["focus", "online", "pageshow"]) addEventListener(e, again);
  ask(true, true); beat();
})();
