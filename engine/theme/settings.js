// Settings: the account, for the owner the guest list, and the model and keys of the question window.
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); }, domain = "";
  function call(path, method, body) {
    return fetch(path, { method: method || "GET", headers: body ? { "Content-Type": "application/json" } : {}, body: body && JSON.stringify(body) })
      .then(function (r) { if (r.status === 401) location.reload(); return r.json().then(function (d) { d.ok = r.ok; return d; }); });
  }
  function day(ms) { var d = new Date(ms); return d.getMonth() + 1 + "월 " + d.getDate() + "일"; }
  function twice(b, ask, sure, act) { // a second press, instead of a dialog
    b.addEventListener("click", function () {
      if (b.dataset.sure) { b.disabled = true; return void act().then(function () { b.disabled = false; delete b.dataset.sure; b.textContent = ask; }); }
      b.dataset.sure = "1"; b.textContent = sure;
      setTimeout(function () { delete b.dataset.sure; b.textContent = ask; }, 4000);
    });
  }
  function show(d) {
    domain = d.domain;
    $("emails").placeholder = "name@" + domain;
    $("list").textContent = "";
    d.members.forEach(function (m) {
      var li = document.createElement("li"), who = document.createElement("span"), when = document.createElement("span"), b = document.createElement("button");
      who.textContent = m.email;
      when.textContent = m.last_at ? day(m.last_at) + " 로그인" : "아직 들어오지 않음";
      b.type = "button"; b.textContent = "빼기"; b.setAttribute("aria-label", m.email + " 빼기");
      twice(b, "빼기", "정말 빼기", function () { return call("/api/members", "DELETE", { email: m.email }).then(function (r) { if (r.ok) { show(r); $("note").textContent = m.email + " 계정을 뺐습니다."; } }); });
      var share = document.createElement("label"), n = document.createElement("input");
      n.type = "number"; n.min = 0; n.max = 1000; n.value = m.daily; n.setAttribute("aria-label", m.email + ", 내 키로 하루에 할 수 있는 질문 수");
      n.addEventListener("change", function () { call("/api/members", "PATCH", { email: m.email, daily: +n.value }).then(function (r) { if (r.ok) $("note").textContent = m.email + ": 내 키로 하루 " + (+n.value || 0) + "번까지 질문합니다."; }); });
      share.append("내 키로 하루 ", n, "번");
      li.append(who, when, share, b);
      $("list").append(li);
    });
  }
  $("invite").addEventListener("submit", function (e) {
    e.preventDefault();
    var v = $("emails").value.trim();
    if (!v) return $("emails").focus();
    call("/api/members", "POST", { emails: v }).then(function (r) {
      if (r.ok) { $("emails").value = ""; $("note").textContent = "초대했습니다. 사이트 주소를 보내 주세요: " + location.origin; show(r); }
      else $("note").textContent = r.bad && r.bad.length ? r.bad.join(", ") + ": " + domain + " 메일만 초대할 수 있습니다." : "초대하지 못했습니다. 다시 시도하세요.";
    });
  });
  // the question window: model and keys
  var MAKERS = [["anthropic", "Claude", "ANTHROPIC_API_KEY", "https://platform.claude.com/settings/keys"], ["openai", "GPT", "OPENAI_API_KEY", "https://platform.openai.com/api-keys"]], owner = false;
  function link(text, href) { var a = document.createElement("a"); a.textContent = text; a.href = href; a.target = "_blank"; a.rel = "noopener"; return a; }
  function showAi(d) {
    var sel = $("model"), any = d.models.some(function (m) { return m.ready; });
    sel.textContent = "";
    d.models.forEach(function (m) { var o = document.createElement("option"); o.value = m.id; o.textContent = m.name + (m.ready ? "" : " (키 없음)"); o.disabled = !m.ready; o.selected = m.id === d.model; sel.append(o); });
    sel.hidden = !any;
    $("share").textContent = !owner && d.daily ? "주인이 나누어 준 질문이 오늘 " + d.left + "번 남았습니다. 자기 키를 넣으면 그 키를 먼저 씁니다." : !any ? "아직 쓸 수 있는 키가 없습니다." : "";
    $("keys").textContent = "";
    MAKERS.forEach(function (p) {
      var f = document.createElement("form"), head = document.createElement("p"), i = document.createElement("input"), b = document.createElement("button");
      f.className = "key";
      if (owner && d.site[p[0]]) { head.textContent = p[1] + " 키가 Cloudflare에 등록되어 있습니다."; f.append(head); return void $("keys").append(f); }
      if (d.own[p[0]]) {
        head.append(p[1] + " 키 …" + d.own[p[0]] + " "); b.type = "button"; b.className = "plain"; b.textContent = "지우기"; head.append(b); f.append(head);
        twice(b, "지우기", "정말 지우기", function () { return call("/api/ai", "DELETE", { provider: p[0] }).then(function (r) { if (r.ok) showAi(r); }); });
        return void $("keys").append(f);
      }
      if (owner) { head.append(p[1] + " 키는 Cloudflare에 " + p[2] + " 이름의 Secret으로 넣습니다. ", link("키 만들기", p[3])); f.append(head); return void $("keys").append(f); }
      if (!d.canStore) return;
      head.append(p[1] + " API 키 ", link("키 만들기", p[3]));
      i.type = "password"; i.autocomplete = "off"; i.spellcheck = false; i.setAttribute("aria-label", p[1] + " API 키"); b.textContent = "저장";
      var row = document.createElement("div"); row.append(i, b); f.append(head, row);
      f.addEventListener("submit", function (e) {
        e.preventDefault();
        if (!i.value.trim()) return i.focus();
        call("/api/ai", "PUT", { provider: p[0], key: i.value.trim() }).then(function (r) {
          i.value = "";
          if (r.ok) { showAi(r); $("ainote").textContent = "저장했습니다. 이 계정에서만 쓰고, 다시 보여 주지 않습니다."; } else $("ainote").textContent = p[1] + " 키의 모양이 아닙니다. 다시 복사해 넣으세요.";
        });
      });
      $("keys").append(f);
    });
  }
  $("model").addEventListener("change", function () { call("/api/ai", "PUT", { model: $("model").value }).then(function (r) { if (r.ok) $("ainote").textContent = "이제 " + $("model").selectedOptions[0].textContent + " 모델이 답합니다."; }); });
  twice($("wipe"), "지난 대화 모두 지우기", "정말 모두 지우기", function () { return call("/api/chats", "DELETE", { all: true }).then(function (r) { if (r.ok) $("ainote").textContent = "대화를 모두 지웠습니다."; }); });

  var off = (document.documentElement.dataset.off || "").split(" "), has = function (id) { return off.indexOf(id) < 0; }; // engine/features.mjs
  call("/api/me").then(function (me) {
    owner = me.owner;
    $("email").textContent = me.email + (me.owner ? " (주인)" : "");
    if (has("ask")) call("/api/ai").then(function (r) { if (r.ok) { showAi(r); $("ai").hidden = false; if (location.hash === "#ai") $("ai").scrollIntoView(); } });
    if (me.owner && has("homework")) { var hw = document.createElement("a"); hw.href = "/me/hw/"; hw.textContent = "과제"; document.querySelector(".top nav").prepend(hw); }
    if (me.owner) call("/api/members").then(function (r) { $("guests").hidden = false; show(r); });
  });
})();
