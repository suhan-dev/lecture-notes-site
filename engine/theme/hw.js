// Homework: the time that is left; what is over leaves the list of the coming ones.
(function () {
  "use strict";
  var en = document.documentElement.lang === "en", next = document.querySelector("#next ol"), soon = document.querySelector(".soon ol[data-max]");
  function day(t) { return Math.floor((t + 324e5) / 864e5); }
  function left(ms) {
    var m = Math.floor(ms / 6e4), h = Math.floor(m / 60), now = Date.now(), d = day(now + ms) - day(now); // days as on a calendar in Korea
    if (ms <= 0) return en ? "over" : "지남";
    if (h >= 48) return en ? d + " days left" : d + "일 남음";
    if (h >= 2) return en ? h + " hours left" : h + "시간 남음";
    return en ? Math.max(m, 1) + " min left" : Math.max(m, 1) + "분 남음";
  }
  function put(el, text) { if (el.textContent !== text) el.textContent = text; }
  function run() {
    var now = Date.now();
    [].forEach.call(document.querySelectorAll(".left[data-due]"), function (s) { put(s, left(Date.parse(s.dataset.due) - now)); });
    [].forEach.call(document.querySelectorAll("li[data-due]"), function (li) {
      var ms = Date.parse(li.dataset.due) - now, s = li.querySelector(".left"), st = li.querySelector(".st");
      if (!li.dataset.done) li.dataset.done = s.textContent ? "1" : "0"; // "handed in" stays
      if (li.dataset.done === "0") put(s, left(ms));
      li.classList.toggle("near", ms > 0 && ms < 1728e5 && li.dataset.done === "0");
      li.classList.toggle("open", ms > 0 && li.dataset.done === "0");
      if (ms > 0) return;
      if (st && st.dataset.s === "wait") st.remove();
      if (li.parentNode === next || li.parentNode === soon) li.remove(); // it stands with its course as well
    });
    if (next) {
      document.getElementById("next").hidden = !next.children.length;
      document.querySelector(".none").hidden = !!next.children.length;
    }
    if (soon) {
      [].forEach.call(soon.children, function (li, i) { li.hidden = i >= +soon.dataset.max; });
      soon.parentNode.hidden = !soon.children.length;
    }
  }
  run();
  setInterval(run, 3e4);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) run(); });
})();
