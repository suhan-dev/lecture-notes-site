// The first page, the page of earlier terms and what both are made of: a course as a book (its name and drawing on the
// cover) with its notes, books and homework beside it. build.mjs hands over its tools as "kit".
import { termLabel } from "./config.mjs";
import { drawing, esc, plain } from "./md.mjs";
import { brief, soon } from "./hw-page.mjs";

/* A cover is a photograph of a cloth-bound book (engine/tools/cover): the course's own, or the plain cloth of its colour with
   the drawing and the name laid on. The matrix puts a board of 133 x 204 onto the front of the book in the picture. */
const BOARD = "matrix(2.788 -.362 -.008 3.047 168.5 87)", FOIL = { copper: "#ece3cf", ochre: "#ece3cf", slate: "#e4e7eb" };
export function cover({ coverUrl, hue = "blue", figureFile, name = "" }) {
  if (coverUrl) return `<span class="cover"><img src="${coverUrl}" width="620" height="789" alt=""></span>`;
  const em = [...name].reduce((n, c) => n + (/[ -~]/.test(c) ? (c === " " ? .32 : .58) : 1.06), 0), size = Math.min(12.4, 112 / (em || 1));
  return `<span class="cover"><svg viewBox="0 0 620 789" aria-hidden="true" style="--foil:${FOIL[hue] || "#e8c67e"}"><image href="/covers/${hue}.webp" width="620" height="789"/><g transform="${BOARD}">${drawing(figureFile).replace(/^<svg/, '<svg x="-6" y="56" width="145" height="100"')}${name && size > 5 ? `<text x="66.5" y="${(37.7 + size * .34).toFixed(1)}" font-size="${size.toFixed(2)}">${esc(name)}</text>` : ""}</g></svg></span>`;
}
export const row = (href, text, more = "", attr = "") => `<li${attr}><a href="${href}"><span class="t">${text}</span>${more ? `<span class="m">${more}</span>` : ""}</a></li>`;

/** The books of a course: the owner's viewers, the textbooks that course.json names, and the PDFs everybody puts in there (engine/reader/shelf.js) */
export const shelf = (course, mine, cls = "") => `<ul data-books="${course.term}/${course.id}" data-name="${esc(course.name)}"${cls ? ` class="${cls}"` : ""}>${mine ? course.books.map((b) => row(b.url, esc(b.name))).join("") : ""}${course.textbooks.filter((b) => !mine || !course.books.some((x) => x.id === b.id)).map((b) => `<li data-b="${b.id}"><a href="/books/read/?b=${b.id}" title="${esc(b.full || b.name)}"><span class="t">${esc((cls && b.full) || b.name)}</span><span class="m"></span></a></li>`).join("")}</ul>`;

/** Where the name of a course leads: its page, or the finished viewer; "" when there is nothing yet */
const main = (x, mine) => (x.live || (mine && x.course.homework.length + x.course.books.length) ? x.course.url : "");

function facts(kit, x, mine) {
  const { course, lectures, pdf } = x, out = [], notes = [];
  if (lectures?.length) {
    const d = lectures.at(-1);
    notes.push(row(kit.docUrl(course, "notes", d.n, course.languages[0]), `${d.n}강 ${esc(plain(d.meta.title || ""))}`, d.meta.date ? kit.day(d.meta.date, "ko") : ""));
  }
  if (pdf) for (const p of pdf.docs) { const n = pdf.info[p.id].pages; notes.push(row(`${pdf.url}?doc=${p.id}`, esc(p.tab), `${n.ko || Object.values(n)[0]}쪽`)); }
  notes.push(...x.docs.filter((d) => mine || !d.private).map((d) => row(course.url + d.at, esc(d.tab), d.pages ? `${d.pages}쪽` : "")));
  out.push(["노트", notes.join("") || `<li class="no">${course.note ? esc(course.note) : "아직 없습니다"}</li>`, course.ready]);
  if (kit.has("textbooks") || (mine && course.books.length)) out.push(["교재", shelf(course, mine)]);
  if (mine && kit.has("homework") && (course.homework.length || x.now)) out.push(["과제", brief(kit, course) || `<li class="no">${course.etl ? "아직 없습니다" : "eTL에 과목이 열리면 나옵니다"}</li>`]);
  return out.map(([k, v, flow]) => `<div><dt>${k}</dt><dd>${v.startsWith("<ul") ? v : `<ul${flow ? ' class="flow"' : ""}>${v}</ul>`}</dd></div>`).join("");
}

function block(kit, x, mine, h) {
  const { course } = x, url = main(x, mine), name = esc(course.name) + (course.prof_short ? ` <small>${esc(course.prof_short)}</small>` : "");
  return `<li class="crs" data-hue="${course.hue}">
${url ? `<a class="cv" href="${url}" tabindex="-1" aria-hidden="true">${cover(course)}</a>` : `<span class="cv">${cover(course)}</span>`}
<${h}>${url ? `<a href="${url}">${name}</a>` : name}</${h}>
<dl>${facts(kit, x, mine)}</dl>
</li>`;
}

export const top = (kit, mine, here = "") => `<header class="top"><a class="site" href="/">${esc(kit.site.name)}</a><nav>${[kit.has("textbooks") && ["/books/", "교재"], mine && kit.has("homework") && ["/me/hw/", "과제"], ["/settings/", "설정"]].filter(Boolean).map(([u, t]) => (t === here ? `<b>${t}</b>` : `<a href="${u}">${t}</a>`)).join("")}</nav></header>`;

/** built: every course with what was made of it, in the order of site.json. Home holds the terms of the newest year, the rest is one page further */
export function homePages(kit, built, { ogHead, hwHead, shelfHead }) {
  const year = kit.site.terms[0]?.id.slice(0, 4), isNow = (t) => t.id.slice(0, 4) === year;
  for (const mine of [false, true]) {
    const term = (t, i, h) => {
      const list = built.filter((x) => x.course.term === t.id && (mine || !x.course.private)).map((x) => ({ ...x, now: isNow(t) }));
      return list.length ? { id: t.id, html: (head) => `<section class="term" id="t${t.id}">\n${head(`<${h}>${termLabel(t.id)}</${h}>`)}\n<ul class="courses">\n${list.map((x) => block(kit, x, mine, h === "h1" && !i ? "h2" : "h3")).join("\n")}\n</ul>\n</section>` } : null;
    };
    const now = kit.site.terms.filter(isNow).map((t, i) => term(t, i, i ? "h2" : "h1")).filter(Boolean), old = kit.site.terms.filter((t) => !isNow(t)).map((t, i) => term(t, i, "h2")).filter(Boolean);
    const at = mine ? "me/" : "", head = mine ? hwHead : ogHead, next = mine && kit.has("homework") ? soon(kit, built.map((x) => x.course)) : "";
    const loose = mine ? kit.site.books.filter((b) => !b.course) : []; // books that belong to no course
    const link = old.length ? '<a class="go" href="/past/">이전 학기 보기</a>' : "";
    kit.write(`${at}index.html`, kit.shell({ title: kit.site.name, cls: "home", head, more: shelfHead, body: `${top(kit, mine)}
<main>
${now.map((t, i) => t.html((h) => `<div class="th">${h}${i ? "" : link}</div>${i ? "" : next}`)).join("\n") || (old.length ? `<div class="th"><h1>${esc(kit.site.name)}</h1>${link}</div>` : "<p>아직 과목이 없습니다. Claude나 Codex에게 과목을 추가해 달라고 하세요.</p>")}
${loose.length ? `<section class="term"><div class="th"><h2>교재</h2></div><ul class="courses">${loose.map((b) => `<li class="crs" data-hue="${b.hue}"><a class="cv" href="${b.url}" tabindex="-1" aria-hidden="true">${cover(b)}</a><h3><a href="${b.url}">${esc(b.name)}</a></h3><p>${esc(b.note || "")}</p></li>`).join("")}</ul></section>` : ""}
</main>` }));
    kit.write(`${at}past/index.html`, kit.shell({ title: "이전 학기", cls: "home past", head, more: shelfHead, body: `${top(kit, mine)}
<main>
<div class="th"><h1>이전 학기</h1><a class="go" href="/">이번 학기 보기</a></div>
${old.map((t) => t.html((h) => h)).join("\n") || "<p>이전 학기가 없습니다.</p>"}
</main>` }));
  }
  return [...kit.site.terms.map((t) => `/${t.id} ${isNow(t) ? "/" : "/past/"}#t${t.id} 302`), ...kit.site.terms.map((t) => `/${t.id}/ ${isNow(t) ? "/" : "/past/"}#t${t.id} 302`)];
}

/** /books/: how to read a textbook here, and everybody's own list of them by course */
export function booksPage(kit, built, how, shelfHead) {
  for (const mine of [false, true]) {
    const block = ({ course }) => `<section class="set" data-hue="${course.hue}"><h2>${esc(course.name)}${course.prof_short ? ` <small>${esc(course.prof_short)}</small>` : ""}</h2><div>${shelf(course, mine, "bks")}</div></section>`;
    const terms = kit.site.terms.map((t) => [t, built.filter((x) => x.course.term === t.id && (mine || !x.course.private))]).filter(([, l]) => l.length);
    kit.write(`${mine ? "me/" : ""}books/index.html`, kit.shell({ title: "교재", cls: "home books", more: shelfHead, body: `${top(kit, mine, "교재")}
<main>
<div class="th"><h1>교재</h1><a class="go" href="#how">사용법</a></div>
<div class="shelf"><p id="sum"></p>
${terms.map(([t, l]) => `<section class="term"><h2>${termLabel(t.id)}</h2>\n${l.map(block).join("\n")}</section>`).join("\n") || "<p>아직 과목이 없습니다.</p>"}
</div>
${how}
</main>` }));
  }
}
