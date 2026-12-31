// Builds dist/: first page, course pages, notes, PDF viewers. Cloudflare Pages runs this after every push.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { ROOT, ENGINE, FIGURES, SETS, loadSite, termLabel } from "./config.mjs";
import { pageInfo, pdfText } from "./pdf.mjs";
import { parse, render, drawing, esc, plain, sourceText, MACROS } from "./md.mjs";
import { courseSection, homeworkPages, mine as mineUrl, overview } from "./hw-page.mjs";

const DIST = path.join(ROOT, "dist");
const THEME = path.join(ENGINE, "theme");
const LANG_NAME = { ko: "한국어", en: "English" };
const T = {
  ko: { home: "강의노트", notes: "강의노트", problems: "문제풀이", pdfs: "PDF", contents: "목차", ask: "질문", prev: "이전", next: "다음", top: "처음으로", n: (n) => `${n}강`, set: (n) => `문제 ${n}`, none: "아직 올린 노트가 없습니다", pages: (n) => `${n}쪽` },
  en: { home: "Notes", notes: "Lecture notes", problems: "Problems", pdfs: "PDF", contents: "Contents", ask: "Ask", prev: "Previous", next: "Next", top: "Top", n: (n) => `Lecture ${n}`, set: (n) => `Problem set ${n}`, none: "No notes yet", pages: (n) => `${n} pages` },
};
const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const day = (iso, lang) => { const [, m, d] = iso.split("-").map(Number); return lang === "ko" ? `${m}월 ${d}일` : `${MONTHS[m - 1]} ${d}`; };

const write = (rel, text) => { const f = path.join(DIST, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
const hash = (f) => crypto.createHash("sha1").update(fs.readFileSync(f)).digest("hex").slice(0, 10);

const site = loadSite(), ASK = site.access !== "open"; // the question window needs an account
fs.rmSync(DIST, { recursive: true, force: true });
fs.cpSync(THEME, DIST, { recursive: true, filter: (f) => !/theme[\\/](figures|(pdf|signin|settings)\.html)/.test(f) });
const PICTURES = ["og.jpg", "favicon.svg", "favicon.ico", "favicon-32.png", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png"];
const ownPicture = (f) => fs.existsSync(path.join(ROOT, "assets", f)); // the owner's own pictures win, and ours do not stand beside them
for (const f of PICTURES) if (ownPicture(f)) fs.copyFileSync(path.join(ROOT, "assets", f), path.join(DIST, f));
if (ownPicture("favicon.ico") && !ownPicture("favicon.svg")) fs.rmSync(path.join(DIST, "favicon.svg"));
if (ownPicture("icon-512.png") && !ownPicture("icon-maskable-512.png")) fs.rmSync(path.join(DIST, "icon-maskable-512.png"));
const there = (f) => fs.existsSync(path.join(DIST, f)), pic = (f) => `/${f}?v=${hash(path.join(DIST, f))}`; // a new picture has a new address: browsers keep icons for months
const ICONS = `<link rel="icon" href="${pic("favicon.ico")}" sizes="32x32">
${there("favicon.svg") ? `<link rel="icon" href="${pic("favicon.svg")}" type="image/svg+xml">\n` : ""}<link rel="apple-touch-icon" sizes="180x180" href="${pic("apple-touch-icon.png")}">
`;
const katexDir = path.dirname(createRequire(import.meta.url).resolve("katex/dist/katex.min.css"));
fs.cpSync(path.join(katexDir, "fonts"), path.join(DIST, "katex/fonts"), { recursive: true, filter: (f) => !/\.(ttf|woff)$/.test(f) });
fs.copyFileSync(path.join(katexDir, "katex.min.css"), path.join(DIST, "katex/katex.min.css"));
// what the question window loads when it is first opened (theme/ask.js)
fs.mkdirSync(path.join(DIST, "lib"));
fs.copyFileSync(path.join(katexDir, "katex.min.js"), path.join(DIST, "lib/katex.min.js"));
fs.copyFileSync(path.join(path.dirname(createRequire(import.meta.url).resolve("markdown-it/package.json")), "dist/markdown-it.min.js"), path.join(DIST, "lib/markdown-it.min.js"));
write("lib/macros.js", `window.MACROS=${JSON.stringify(MACROS)};\n`);
const V = Object.fromEntries(["style.css", "read.css", "read.js", "settings.js", "ask.js", "ask.css", "pages.js", "keep.js", "copy.js", "hw.js", "hw.css"].map((f) => [f, hash(path.join(DIST, f))]));

const HW = `<link rel="stylesheet" href="/hw.css?v=${V["hw.css"]}">\n<script src="/hw.js?v=${V["hw.js"]}" defer></script>\n`; // homework, on the owner's pages
function shell({ title, lang = "ko", body, math = false, script = false, cls = "", head = "" }) {
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="robots" content="noindex, nofollow">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#1c1c1e" media="(prefers-color-scheme: dark)">
${ICONS}<link rel="manifest" href="/site.webmanifest">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="${esc(site.name)}">
${head === HW ? "" : head}<link rel="stylesheet" href="/fonts/pretendard.css">
${math ? '<link rel="stylesheet" href="/katex/katex.min.css">\n' : ""}<link rel="stylesheet" href="/style.css?v=${V["style.css"]}">
${cls === "reading" ? `<link rel="stylesheet" href="/read.css?v=${V["read.css"]}">\n` : ""}${math ? `<script src="/lib/macros.js" defer></script>\n<script src="/copy.js?v=${V["copy.js"]}" defer></script>\n` : ""}${script ? `<script src="/keep.js?v=${V["keep.js"]}" defer></script>\n<script src="/read.js?v=${V["read.js"]}" defer></script>\n${ASK ? `<link rel="stylesheet" href="/ask.css?v=${V["ask.css"]}">\n<script src="/ask.js?v=${V["ask.js"]}" data-text="text.json" defer></script>\n` : ""}` : ""}${head === HW ? HW : ""}</head>
<body${cls ? ` class="${cls}"` : ""}>
${body}
</body>
</html>
`;
}

/* ---------- notes ---------- */
const at = (course, lang) => course.url + (lang === course.languages[0] ? "" : `${lang}/`);
const docUrl = (course, set, n, lang) => `${at(course, lang)}${set === "notes" ? "" : "problems/"}${n}/`;

function langSwitch(course, lang, url) {
  if (course.languages.length < 2) return "";
  return `<nav class="langs">${course.languages.map((l) => (l === lang ? `<b lang="${l}">${LANG_NAME[l]}</b>` : `<a lang="${l}" hreflang="${l}" href="${url(l)}" data-lang>${LANG_NAME[l]}</a>`)).join("")}</nav>`;
}

function buildSet(course, set, lang) {
  const t = T[lang];
  const docs = course[set].filter((d) => d.files[lang]).map((d) => parse(d.files[lang], { n: d.n, lang }));
  const dir = path.join(course.dir, set);
  docs.forEach((doc, i) => {
    const { html } = render(doc, { docs, dir, href: (d) => docUrl(course, set, d.n, lang) });
    const label = set === "notes" ? t.n(doc.n) : t.set(doc.n);
    let toc = "", open = false;
    for (const h of doc.headHtml) {
      if (h.level === 2) toc += `${open ? "</ol>" : ""}</li><li><a href="#${h.id}"><span class="n">${h.num}</span><span>${h.html}</span></a><ol>`, open = true;
      else toc += `<li><a href="#${h.id}"><span class="n">${h.num}</span><span>${h.html}</span></a></li>`;
    }
    toc = toc.replace(/^<\/li>/, "") + (open ? "</ol></li>" : "");
    toc = toc.replace(/<ol><\/ol>/g, "");
    const pn = (d, w, c) => (d ? `<a class="${c}" href="${docUrl(course, set, d.n, lang)}"><small>${w}</small>${md1(d.meta.title)}</a>` : "");
    const body = `<header class="bar">
<nav class="crumbs"><a href="/">${esc(site.name)}</a><a href="${at(course, lang)}">${esc(nameOf(course, lang))}</a></nav>
<button class="toc-btn" type="button" aria-expanded="false" aria-controls="toc">${t.contents}</button>
${ASK ? `<button class="ask-btn" type="button" aria-expanded="false">${t.ask}</button>` : ""}
${langSwitch(course, lang, (l) => docUrl(course, set, doc.n, l))}
</header>
<div class="read">
<nav id="toc" aria-label="${t.contents}"><ol>${toc}</ol></nav>
<main class="doc">
<header class="head"><p>${label}<time datetime="${doc.meta.date || ""}">${doc.meta.date ? day(doc.meta.date, lang) : ""}</time></p><h1>${md1(doc.meta.title)}</h1></header>
${html}<nav class="pn">${pn(docs[i - 1], t.prev, "prev")}${pn(docs[i + 1], t.next, "next")}</nav>
</main>
</div>
<div class="scrim" hidden></div>`;
    write(`${docUrl(course, set, doc.n, lang)}index.html`, shell({ title: `${plain(doc.meta.title || "")}, ${nameOf(course, lang)} ${label}`, lang, body, math: true, script: true, cls: "reading" }));
    write(`${docUrl(course, set, doc.n, lang)}text.json`, JSON.stringify({ course: nameOf(course, lang), title: `${label} ${doc.meta.title}`, ...sourceText(doc, docs) }));
  });
  const pics = path.join(dir, "figures");
  if (docs.length && fs.existsSync(pics)) for (const d of docs) {
    fs.cpSync(pics, path.join(DIST, docUrl(course, set, d.n, lang), "figures"), { recursive: true, filter: (f) => /\.cut\.svg$/.test(f) || !/\.(svg|py|mjs)$/.test(f) }); // our drawings go into the page itself, a cut-out picture is a file
  }
  return docs;
}
const md1 = (s) => esc(s || "").replace(/\$([^$]+)\$/g, "$1");
const nameOf = (c, lang) => (lang === "en" && c.name_en) || c.name;

/* ---------- PDF documents: the viewer of course-notes-skills with this course's settings ---------- */
// the text of every PDF beside it, and the scripts that lay it over the pages and open the question window
const PDFJS = /<script src="[^"]*\/pdf(?:\.min)?\.js"><\/script>/;
function texts(dir, title, { from, made } = {}) { // dir: a folder of dist/ with a viewer in it; title(file) → what the question window calls the document
  const page = path.join(DIST, dir, "index.html"), html = fs.readFileSync(page, "utf8");
  if (!PDFJS.test(html)) return;
  // made before and kept in the repository (engine/tools/ported.mjs), or read now; x.tex beside x.pdf is its source
  if (made && fs.existsSync(made)) fs.cpSync(made, path.join(DIST, dir, "text"), { recursive: true });
  else for (const f of fs.readdirSync(path.join(DIST, dir)).filter((f) => f.endsWith(".pdf"))) {
    const [src] = [".tex", ".md"].map((x) => from && path.join(from, f.replace(/\.pdf$/, x))).filter((x) => x && fs.existsSync(x));
    write(`${dir}text/${f.slice(0, -4)}.json`, JSON.stringify({ ...title(f), ...pdfText(path.join(DIST, dir, f), src ? fs.readFileSync(src, "utf8") : "", src?.endsWith(".md") ? MACROS : null) }));
  }
  fs.writeFileSync(page, html.replace(PDFJS, (s) => `${s}\n<script src="/keep.js?v=${V["keep.js"]}"></script>\n<script src="/pages.js?v=${V["pages.js"]}"${ASK ? ` data-ask="/ask.css?v=${V["ask.css"]}"` : ""}></script>`)
    .replace(/<\/body>\s*<\/html>\s*$/, () => `${ASK ? `<script src="/lib/macros.js" defer></script>\n<script src="/copy.js?v=${V["copy.js"]}" defer></script>\n<script src="/ask.js?v=${V["ask.js"]}" defer></script>\n` : ""}</body>\n</html>\n`));
}
const kst = (d) => new Date(d.getTime() + 9 * 3600e3).toISOString().replace("T", " ").slice(0, 16) + " KST";
async function buildPdfs(course, url) {
  const docs = course.pdfs.filter((p) => Object.keys(p.files).length);
  if (!docs.length) return null;
  const out = url.replace(/^\//, "");
  const info = {}, stamp = [];
  let newest = null;
  for (const p of docs) {
    info[p.id] = { pages: {} };
    for (const [l, f] of Object.entries(p.files)) {
      const src = path.join(course.dir, "pdf", f), i = pageInfo(src);
      info[p.id].pages[l] = i.pages;
      stamp.push(hash(src));
      if (i.date && (!newest || i.date > newest)) newest = i.date;
      fs.mkdirSync(path.join(DIST, out), { recursive: true });
      fs.copyFileSync(src, path.join(DIST, out, f));
    }
  }
  const [first, ...rest] = docs;
  write(`${out}manifest.json`, JSON.stringify({ version: crypto.createHash("sha1").update(stamp.join()).digest("hex").slice(0, 10), updated: newest ? kst(newest) : "", pages: info[first.id].pages, docs: Object.fromEntries(rest.map((p) => [p.id, info[p.id]])) }));
  const key = `${course.term}.${course.id}`;
  const settings = `var DOCS = ${JSON.stringify(docs.map((p) => ({ id: p.id, tab: p.tab, title: `${course.name} ${p.tab}`, solutions: !!p.solutions, files: p.files })))};
  var DEFAULT_LANG = '${course.languages[0]}';
  var LS_LANG = '${key}.lang', LS_POS = '${key}.pos.', SS_SOL = '${key}.sol.', MARK = 'pb';
  `;
  const html = fs.readFileSync(path.join(THEME, "pdf.html"), "utf8")
    .replace(/var DOCS = \[[\s\S]*?(?=\/\* =+ 과목 설정 끝)/, () => settings)
    .replace(/<title>.*?<\/title>/, `<title>${esc(course.name)}</title>\n<meta name="robots" content="noindex, nofollow">`)
    .replace(/(<meta name="description" content=")[^"]*/, `$1${esc(course.name)}`)
    .replace(/<span class="long">.*?<\/span><span class="short">.*?<\/span>/, `<span class="long">${esc(course.name)}</span><span class="short">${esc(course.name)}</span>`);
  write(`${out}index.html`, html);
  texts(out, (f) => ({ course: course.name, title: docs.find((p) => Object.values(p.files).includes(f)).tab }), { from: path.join(course.dir, "pdf") });
  return { docs, info, url };
}

/* ---------- course page ---------- */
// mine: the owner's page, with homework on it; the server shows it in place of the guests' page (functions/_middleware.js)
function coursePage(course, lang, sets, pdf, mine) {
  const t = T[lang], hw = mine ? courseSection(kit, course, lang) : "";
  const list = (set) => {
    const docs = sets[set];
    if (!docs.length) return "";
    const rows = docs.map((d) => `<li><a href="${docUrl(course, set, d.n, lang)}"><span class="n">${d.n}</span><span class="t">${md1(d.meta.title)}</span><time datetime="${d.meta.date || ""}">${d.meta.date ? day(d.meta.date, lang) : ""}</time></a></li>`);
    return `<section><h2>${t[set]}</h2><ol class="rows">${rows.join("")}</ol></section>`;
  };
  const pdfs = pdf ? `<section><h2>${t.pdfs}</h2><ol class="rows">${pdf.docs.map((p, i) => `<li><a href="${pdf.url}${i || (mine && pdf.url === course.url) ? `?doc=${p.id}` : ""}"><span class="t">${esc(p.tab)}</span><time>${t.pages(pdf.info[p.id].pages[lang] || Object.values(pdf.info[p.id].pages)[0])}</time></a></li>`).join("")}</ol></section>` : "";
  const body = `<header class="bar"><nav class="crumbs"><a href="/">${esc(site.name)}</a></nav>${langSwitch(course, lang, (l) => at(course, l))}</header>
<main class="course-page">
<header><div>${drawing(course.figureFile)}</div><h1>${esc(nameOf(course, lang))}</h1><p>${[termLabel(course.term, lang), course.prof].filter(Boolean).map(esc).join(", ")}</p></header>
${hw}${list("notes")}${list("problems")}${pdfs}
</main>`;
  write(`${mine ? mineUrl(at(course, lang)) : at(course, lang)}index.html`, shell({ title: `${nameOf(course, lang)} ${t.notes}`, lang, body, cls: "reading", head: hw ? HW : "" }));
}
const kit = { site, ASK, hwHead: HW, write, shell, at, docUrl, nameOf, md1, langSwitch,
  copy: (from, to, filter) => { fs.mkdirSync(path.dirname(path.join(DIST, to)), { recursive: true }); fs.cpSync(from, path.join(DIST, to), { recursive: true, filter }); } };

/* ---------- first page ---------- */
function status(course, lectures, pdf, now) {
  const t = T.ko;
  if (course.note) return course.note;
  if (lectures?.length) {
    const last = lectures.at(-1);
    return now && last.meta.date ? `${last.n}강, ${day(last.meta.date, "ko")} 수업까지` : `${lectures.length}강`;
  }
  const mf = path.join(course.dir, "site/manifest.json");
  const pages = pdf ? pdf.info[pdf.docs[0].id].pages : course.ready && fs.existsSync(mf) ? JSON.parse(fs.readFileSync(mf, "utf8")).pages : null;
  if (pages) return t.pages(pages.ko || pages.en);
  return course.ready ? "" : t.none;
}

const card = (url, item, name, line, own) => {
  const inner = `${drawing(item.figureFile).replace(/<path class="c"/g, '<path class="c" pathLength="1"')}<span class="name">${esc(name)}</span><span class="meta">${esc(line)}</span>`;
  const li = (u) => (u ? `<li><a class="course" href="${u}">${inner}</a></li>` : `<li><div class="course">${inner}</div></li>`);
  return { html: li(url), own: li(url || own), mine: !!item.private }; // own: on the owner's first page
};
const sections = [];
for (const term of site.terms) {
  const cards = [];
  for (const course of term.courses) {
    let lectures = null, pdf = null, live = course.ready;
    if (course.ready) {
      fs.cpSync(path.join(course.dir, "site"), path.join(DIST, course.url), { recursive: true });
      texts(course.url.slice(1), (f) => ({ course: course.name, title: f.slice(0, -4).replace(/_/g, " ") }), { made: path.join(course.dir, "text") });
    }
    else {
      const written = SETS.some((s) => course[s].length) || (course.private && course.homework.length > 0);
      pdf = await buildPdfs(course, written ? `${course.url}pdf/` : course.url);
      if (written) for (const lang of course.languages) {
        const sets = Object.fromEntries(SETS.map((s) => [s, buildSet(course, s, lang)]));
        if (lang === course.languages[0]) lectures = sets.notes;
        coursePage(course, lang, sets, pdf, course.private);
        if (!course.private && course.homework.length) coursePage(course, lang, sets, pdf, true);
      } else if (course.homework.length) for (const lang of course.languages) coursePage(course, lang, { notes: [], problems: [] }, pdf, true);
      live = written || !!pdf;
    }
    for (const lang of course.homework.length ? course.languages : []) homeworkPages(kit, course, lang);
    cards.push(card(live && course.url, course, course.name, [course.prof_short, status(course, lectures, pdf, term.now)].filter(Boolean).join(", "), course.homework.length && course.url));
  }
  sections.push({ id: `t${term.id}`, title: termLabel(term.id), now: term.now, cards });
}
if (site.books.length) {
  for (const b of site.books) {
    if (b.ready) { // a finished viewer is taken as it is; only the line that keeps the place in the account is added
      fs.cpSync(path.join(b.dir, "site"), path.join(DIST, b.url), { recursive: true });
      const page = path.join(DIST, b.url, "index.html");
      if (fs.existsSync(page)) {
        const html = fs.readFileSync(page, "utf8");
        if (!html.includes("/keep.js")) fs.writeFileSync(page, html.replace(/<\/body>/i, `<script src="/keep.js?v=${V["keep.js"]}" defer></script>\n</body>`));
      }
    }
    else await buildPdfs(b, b.url);
  }
  sections.splice(1, 0, { id: "books", title: "교재", cards: site.books.map((b) => card(b.url, b, b.name, b.note || "")) });
}
const ABOUT = site.access === "open" ? "학기별 강의노트와 문제풀이" : "학기별 강의노트와 문제풀이. 초대받은 학교 메일로 로그인해서 읽습니다.";
const og = { "og:type": "website", "og:locale": "ko_KR", "og:site_name": site.name, "og:url": `${site.origin}/`, "og:title": site.name, "og:description": ABOUT,
  "og:image": `${site.origin}/og.jpg?v=${hash(path.join(DIST, "og.jpg"))}`, "og:image:type": "image/jpeg", "og:image:width": "2400", "og:image:height": "1260", "og:image:alt": site.name };
const ogHead = Object.entries(og).map(([k, v]) => `<meta property="${k}" content="${esc(v)}">\n`).join("") + `<meta name="twitter:card" content="summary_large_image">\n`;
// "/" for guests, "/me/" for the owner (the server answers the owner's "/" with it): the same page and what only the owner sees
const soon = overview(kit, site.terms.flatMap((t) => t.courses));
for (const mine of [false, true]) {
  const shown = sections.map((s) => ({ ...s, cards: s.cards.filter((c) => mine || !c.mine) })).filter((s) => s.cards.length)
    .map((s) => `<section class="term${s.now ? " now" : ""}" id="${s.id}">\n<h2>${s.title}</h2>\n<ul>\n${s.cards.map((c) => (mine ? c.own : c.html)).join("\n")}\n</ul>\n</section>`);
  write(`${mine ? "me/" : ""}index.html`, shell({ title: site.name, cls: "home", head: mine ? HW : ogHead,
    body: `<main>\n<header><h1>${esc(site.name)}</h1>${mine ? '<nav><a href="/me/hw/">과제</a><a href="/settings/">설정</a></nav>' : '<a href="/settings/">설정</a>'}</header>\n${mine ? soon : ""}${shown.join("\n") || "<p>아직 과목이 없습니다. Claude나 Codex에게 과목을 추가해 달라고 하세요.</p>"}\n</main>` }));
}
write("signin.html", shell({ title: site.name, cls: "home signin", head: ogHead, body: fs.readFileSync(path.join(THEME, "signin.html"), "utf8").replace("%NAME%", esc(site.name)).replace("%FIG%", drawing(path.join(FIGURES, "qm1.svg"))) }));
write("settings/index.html", shell({ title: "설정", cls: "home settings", body: fs.readFileSync(path.join(THEME, "settings.html"), "utf8") }));
// files without content skip the server and its daily count of requests. Whole names only: "/fonts/*" would let
// "/fonts/..%2fme/…" past the door (engine/test/door.mjs)
write("_routes.json", JSON.stringify({ version: 1, include: ["/*"], exclude: ["/fonts/pretendard.css", "/katex/katex.min.css", "/style.css", "/read.css", "/read.js", "/settings.js", "/ask.js", "/ask.css", "/pages.js", "/keep.js", "/copy.js", "/hw.js", "/hw.css", "/lib/katex.min.js", "/lib/markdown-it.min.js", "/lib/macros.js", "/build.json", "/robots.txt", "/site.webmanifest", ...PICTURES.filter(there).map((f) => `/${f}`)] }));
write("site.webmanifest", JSON.stringify({ id: "/", name: site.name, short_name: site.name, description: "학기별 강의노트와 문제풀이", lang: "ko", start_url: "/", scope: "/", display: "standalone", background_color: "#ffffff", theme_color: "#ffffff",
  icons: [["icon-192.png", 192, "any"], ["icon-512.png", 512, "any"], ["icon-maskable-512.png", 512, "maskable"]].filter(([f]) => there(f)).map(([f, s, purpose]) => ({ src: pic(f), sizes: `${s}x${s}`, type: "image/png", purpose })) }));
write("_redirects", [...site.terms.flatMap((t) => [`/${t.id} / 302`, `/${t.id}/ / 302`]), "/hw /me/hw/ 302", "/hw/ /me/hw/ 302"].join("\n") + "\n");
let commit = process.env.CF_PAGES_COMMIT_SHA || "";
if (!commit) try { commit = execFileSync("git", ["-C", ROOT, "rev-parse", "HEAD"], { stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch { /* not a repository yet */ }
write("build.json", JSON.stringify({ commit }));
// the viewers are taken as they are and know nothing of this site: they get its icons and, where it runs as an app on a phone, which has no back button, a way home
const HOME = `<script>if(navigator.standalone||matchMedia("(display-mode: standalone)").matches)addEventListener("DOMContentLoaded",function(){var b=document.querySelector("#bar,.brand"),a=document.createElement("a"),s=document.createElement("style");if(!b||document.querySelector('a[href="/"]'))return;a.href="/";a.id="apphome";a.setAttribute("aria-label","처음으로");s.textContent="#apphome{flex:none;align-self:center;display:grid;place-items:center;width:36px;height:44px;margin:-10px 0;color:inherit;border:0;text-decoration:none}@media(max-width:640px){#bar #title{display:none}}";a.innerHTML='<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.5 4 6.5 10l6 6"/></svg>';document.head.append(s);b.prepend(a)})</script>\n`;
for (const f of fs.readdirSync(DIST, { recursive: true }).map(String).filter((f) => /(^|[\\/])index\.html$/.test(f))) {
  const html = fs.readFileSync(path.join(DIST, f), "utf8");
  if (!html.includes('rel="icon"')) write(f, html.replace(/<\/head>/i, (s) => ICONS + HOME + s));
}

/* ---------- Cloudflare Pages limits (checked 2026-12-31): 25 MiB a file, 20,000 files on the free plan ---------- */
const files = fs.readdirSync(DIST, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.join(f.parentPath || f.path, f.name));
const big = files.filter((f) => fs.statSync(f).size > 25 * 1024 * 1024);
if (big.length || files.length > 20000) {
  for (const f of big) console.error(`${path.relative(DIST, f)}: over 25 MiB, Cloudflare refuses it`);
  if (files.length > 20000) console.error(`${files.length} files, Cloudflare takes 20,000`);
  process.exit(1);
}
console.log(`built ${files.length} files, ${(files.reduce((a, f) => a + fs.statSync(f).size, 0) / 1e6).toFixed(1)} MB`);
