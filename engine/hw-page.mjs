// Homework on the site, for the owner alone: everything here is written under /me/ (functions/_middleware.js guards it).
// build.mjs hands over its tools as "kit"; the data comes from engine/hw.mjs by way of config.mjs.
import fs from "node:fs";
import path from "node:path";
import { homeworkState, isOpen } from "./config.mjs";
import { esc, parse, plain, render, sourceText } from "./md.mjs";

const T = {
  ko: { name: "과제", nth: (n) => `과제 ${n}`, due: "마감", late: "늦은 제출", points: "배점", files: "첨부", answer: "답지", done: "제출함", opens: "열리는 때", until: (s) => `${s}까지`, pt: (n) => `${n}점`, nodue: "정해지지 않음",
    source: "eTL에서 열기", all: ["모두 열기", "모두 가리기"], given: "안내", changes: "바뀐 내용", rule: "이 과제의 AI 사용 규칙", gone: "eTL에서 없어진 과제입니다.",
    state: { wait: "준비 중", ready: "준비됨", check: "준비됨, 확인할 곳 있음", changed: "문제가 바뀌어 고치는 중" },
    old: "문제가 바뀌었습니다. 아래 답지는 바뀌기 전의 문제에 맞춘 것입니다.",
    log: (l) => (l.due ? `마감 ${l.due[0] || "없음"}에서 ${l.due[1] || "없음"}으로` : l.file ? `${l.file} 새로 올라옴` : l.gone ? `${l.gone} 없어짐` : l.note || "안내 글이 바뀜"), contents: "문제", ask: "질문" },
  en: { name: "Homework", nth: (n) => `Homework ${n}`, due: "Due", late: "Late", points: "Points", files: "Files", answer: "Answers", done: "Handed in", opens: "Opens", until: (s) => `until ${s}`, pt: (n) => n, nodue: "not set",
    source: "Open on eTL", all: ["Show all", "Hide all"], given: "Instructions", changes: "Changes", rule: "Rule on AI for this homework", gone: "No longer on eTL.",
    state: { wait: "in preparation", ready: "ready", check: "ready, with places to check", changed: "being corrected, the sheet was changed" },
    old: "The sheet was changed. The answers below still belong to the earlier one.",
    log: (l) => (l.due ? `due ${l.due[0] || "not set"} → ${l.due[1] || "not set"}` : l.file ? `${l.file} is new` : l.gone ? `${l.gone} is gone` : l.note || "the instructions changed"), contents: "Problems", ask: "Ask" },
};
const DAYS = { ko: "일 월 화 수 목 금 토".split(" "), en: "Sun Mon Tue Wed Thu Fri Sat".split(" ") }, MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
/** "2027-03-05T23:59" → "3월 5일 (금) 23:59" */
export function moment(t, lang = "ko") {
  const [d, hm] = t.split("T"), [y, m, day] = d.split("-").map(Number), w = DAYS[lang][new Date(Date.UTC(y, m - 1, day)).getUTCDay()];
  return lang === "ko" ? `${m}월 ${day}일 (${w})${hm ? ` ${hm}` : ""}` : `${w} ${MONTHS[m - 1]} ${day}${hm ? `, ${hm}` : ""}`;
}
const zone = (t) => (t ? `${t}+09:00` : "");
const size = (n) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(Math.round(n / 1e3), 1)} KB`);

export const mine = (url) => (url.startsWith("/me/") ? url : `/me${url}`); // the owner's address of a course page
export const hwUrl = (kit, course, h, lang) => `${mine(kit.at(course, lang))}hw/${h.n}/`;

/** Rows of a list; hw.js counts the time and moves what is over */
export function rows(kit, list, lang, withCourse) {
  const t = T[lang];
  return list.map(({ course, h }) => {
    const state = homeworkState(h), line = [withCourse && kit.nameOf(course, lang), h.due && moment(h.due, lang), h.opens && isOpen({ ...h, opens: undefined, answer: true }) && `${t.opens} ${moment(h.opens, lang)}`].filter(Boolean).join(", ");
    return `<li${h.due ? ` data-due="${zone(h.due)}"` : ""}${h.gone ? ' class="gone"' : ""}><a href="${hwUrl(kit, course, h, lang)}"><b>${esc(h.title)}</b><span>${esc(line)}</span>${t.state[state] ? `<span class="st" data-s="${state}">${t.answer} ${t.state[state]}</span>` : ""}<span class="left">${h.submitted ? t.done : ""}</span></a></li>`;
  }).join("\n");
}
const byDue = (a, b) => ((a.h.due || "9") < (b.h.due || "9") ? -1 : 1);
const over = (h, now) => !!h.gone || (h.due ? Date.parse(zone(h.due)) < now : !!h.submitted || Date.parse(h.given) + 60 * 864e5 < now); // without a deadline: two months

/** The section on a course page */
export function courseSection(kit, course, lang) {
  const list = course.homework.map((h) => ({ course, h })).reverse();
  return list.length ? `<section class="hw"><h2>${T[lang].name}</h2><ol class="due" data-lang="${lang}">${rows(kit, list, lang)}</ol></section>` : "";
}

/** /me/hw/ and what stands at the top of the owner's first page; returns that part */
export function overview(kit, courses) {
  const now = Date.now(), all = courses.flatMap((course) => course.homework.map((h) => ({ course, h }))).sort(byDue);
  const next = all.filter((x) => !over(x.h, now)), past = all.filter((x) => over(x.h, now)).reverse();
  kit.write("me/hw/index.html", kit.shell({ title: "과제", cls: "reading", head: kit.hwHead, body: `<header class="bar"><nav class="crumbs"><a href="/">${esc(kit.site.name)}</a></nav></header>
<main class="course-page hw">
<h1>과제</h1>
<section id="next"${next.length ? "" : " hidden"}><h2>다가오는 과제</h2><ol class="due">${rows(kit, next, "ko", true)}</ol></section>
<p class="none"${next.length ? " hidden" : ""}>다가오는 과제가 없습니다. eTL에 과제가 올라오면 다음 확인 때 여기에 나옵니다.</p>
<section id="past"${past.length ? "" : " hidden"}><h2>지난 과제</h2><ol class="due">${rows(kit, past, "ko", true)}</ol></section>
</main>` }));
  const soon = next.filter((x) => !x.h.submitted);
  return soon.length ? `<section class="term soon"><h2>다가오는 과제</h2><ol class="due" data-max="4">${rows(kit, soon, "ko", true)}</ol></section>` : "";
}

/** One page for each homework and language */
export function homeworkPages(kit, course, lang) {
  const t = T[lang], dir = path.join(course.dir, "homework"), notes = course.notes.filter((d) => d.files[lang]).map((d) => parse(d.files[lang], { n: d.n, lang }));
  for (const h of course.homework) {
    const url = hwUrl(kit, course, h, lang), state = homeworkState(h);
    const sheets = h.sheets || [], files = sheets.filter((s) => !s.picture);
    const doc = h.files[lang] && parse(h.files[lang], { n: h.n, lang });
    const { html = "" } = doc ? render(doc, { docs: notes, dir, href: (d) => kit.docUrl(course, "notes", d.n, lang) }) : {};
    const pics = path.join(dir, "figures"), own = `${String(h.n).padStart(2, "0")}-`; // figures/03-…: of homework 3
    if (fs.existsSync(pics)) for (const f of fs.readdirSync(pics)) if (f.startsWith(own) && !/\.(svg|py|mjs)$/.test(f)) kit.copy(path.join(pics, f), `${url.slice(1)}figures/${f}`);

    const facts = [
      [t.due, h.due ? `<time datetime="${zone(h.due)}">${moment(h.due, lang)}</time> <span class="left" data-due="${zone(h.due)}"></span>` : t.nodue],
      h.opens && [t.opens, moment(h.opens, lang)],
      h.until && [t.late, t.until(moment(h.until, lang))],
      h.points && [t.points, t.pt(h.points)],
      h.submitted && [t.done, moment(h.submitted, lang)],
      files.length && [t.files, files.map((s) => `<a href="${esc(s.page)}" target="_blank" rel="noopener">${esc(s.name)}</a> <small>${size(s.size)}</small>`).join("<br>")],
      t.state[state] && [t.answer, t.state[state]],
      ["eTL", `<a href="${esc(h.url)}" target="_blank" rel="noopener">${t.source}</a>`],
    ].filter(Boolean).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
    const problems = doc ? doc.blocks.filter((b) => b.type === "problem") : [];
    const toc = problems.map((b) => `<li><a href="#${b.label.replace(/:/g, "-")}"><span class="n">${b.num}</span><span>${kit.md1(b.title)}</span></a></li>`).join("");
    const body = `<header class="bar">
<nav class="crumbs"><a href="/">${esc(kit.site.name)}</a><a href="${kit.at(course, lang)}">${esc(kit.nameOf(course, lang))}</a><a href="/me/hw/">${t.name}</a></nav>
${toc ? `<button class="toc-btn" type="button" aria-expanded="false" aria-controls="toc">${t.contents}</button>` : ""}
${doc && kit.ASK ? `<button class="ask-btn" type="button" aria-expanded="false">${t.ask}</button>` : ""}
${kit.langSwitch(course, lang, (l) => hwUrl(kit, course, h, l))}
</header>
<div class="read">
<nav id="toc" aria-label="${t.contents}"><ol>${toc}</ol></nav>
<main class="doc hw">
<header class="head"><p>${t.nth(h.n)}</p><h1>${esc(h.title)}</h1>${doc?.meta.title ? `<p class="topic">${kit.md1(doc.meta.title)}</p>` : ""}</header>
<dl class="facts">${facts}</dl>
${h.gone ? `<p class="say">${t.gone}</p>` : ""}${h.text ? `<section class="blk given"><p class="blk-h"><b>${t.given}</b></p>${given(h, sheets, lang)}</section>` : ""}
${h.log?.length ? `<section class="blk changes"><p class="blk-h"><b>${t.changes}</b></p><ul>${[...h.log].reverse().map((l) => `<li><time>${moment(l.at, lang)}</time> ${esc(t.log({ ...l, due: l.due?.map((d) => d && moment(d, lang)) }))}</li>`).join("")}</ul></section>` : ""}
${h.ai ? `<section class="blk caution"><p class="blk-h"><b>${t.rule}</b></p><p>${esc(h.ai)}</p></section>` : ""}
${doc && state === "changed" ? `<p class="say">${t.old}</p>` : ""}${problems.length ? `<p class="tools"><button type="button" class="sol sol-all" aria-expanded="false"><span>${t.all[0]}</span><span>${t.all[1]}</span></button></p>` : ""}
${html}</main>
</div>
<div class="scrim" hidden></div>`;
    kit.write(`${url.slice(1)}index.html`, kit.shell({ title: `${plain(h.title)}, ${kit.nameOf(course, lang)}`, lang, body, math: true, script: true, cls: "reading", head: kit.hwHead }));
    if (doc) kit.write(`${url.slice(1)}text.json`, JSON.stringify({ course: kit.nameOf(course, lang), title: `${t.nth(h.n)} ${h.title}`, ...sourceText(doc, notes) }));
  }
}

/** The teacher's words from eTL; a picture stands where it stood */
function given(h, sheets, lang) {
  const doc = parse("", { n: 0, lang, source: h.text.replace(/!\[\]\(file:(\d+)\)/g, (_, id) => { const s = sheets.find((x) => x.id === +id); return s ? `${s.picture ? "!" : ""}[${s.name.replace(/[[\]]/g, "")}](<${s.picture || s.page}>)` : ""; }) });
  doc.tokens.forEach((t, i) => { if (t.meta?.figure) { t.meta = null; doc.tokens[i - 1].hidden = doc.tokens[i + 1].hidden = false; } }); // no number, no caption
  return render(doc, { docs: [], href: () => "", dir: "" }).html;
}
