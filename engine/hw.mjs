// npm run hw                            homework of the current term from eTL → courses/<term>/<id>/homework/; prints what changed and what to do
// npm run hw -- <term>/<id> …           only these courses, any term
// npm run hw -- add <term>/<id> <notice|file> <eTL number> [due YYYY-MM-DDTHH:MM]     homework that is only in a notice or a file
// npm run hw -- start <term>/<id>/<n>   the files for the answer, in the right form
// Reads eTL only (engine/lms.mjs). What to do with the output: guide/homework.md.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { ROOT, homeworkState, isOpen, loadCourse, loadSite, readJson } from "./config.mjs";
import { HOST, api, clean, courseFiles, kst, myCourses, notices, plainText, save, stop, termOf, words } from "./lms.mjs";

const args = process.argv.slice(2), now = Date.now(), NOW = kst(new Date(now).toISOString()).replace(" ", "T"), TODAY = NOW.slice(0, 10);
const sha = (s) => crypto.createHash("sha1").update(s).digest("hex").slice(0, 10), pad = (n) => String(n).padStart(2, "0");
const local = (iso) => (iso ? kst(iso).replace(" ", "T") : undefined); // all times in the files are Korean time
let written = 0;
const put = (f, d) => { const s = JSON.stringify(d, null, 2) + "\n"; if (!fs.existsSync(f) || fs.readFileSync(f, "utf8") !== s) { written++; fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); } };
const say = new Map(), tell = (c, line) => say.set(c, [...(say.get(c) || []), line]); // courses are read at the same time and reported one after the other

/* ---------- what counts as homework, by its name ---------- */
const HOMEWORK = /\bhw|home\s?work|과제|숙제|problem\s*set|\bps\s*\d|assig?n?ment|연습\s?문제|exercise|practice/i;
const EXAM = /고사|시험|exam|mid-?term|\bfinal\b(?!.*(paper|project|lab|report))|퀴즈|quiz/i; // never answered
const OTHER = /소감|후기|설문|survey|보고서|report|에세이|essay|발표|poster|포스터|프로젝트|project|랩노트|서평|글쓰기|초고|개요|출석|태도|참여|윤리|질문|조사|paper|체크리스트|성적/i;
const SOLUTION = /sol|풀이|정답|답안|해설|채점|성적|점수|score|grade/i;
const MARKS = /채점|성적|점수|클레임|claim|score|grad(e|ing)/i;
const RECENT = 21 * 864e5; // what is older when a course is read for the first time is no news
const number = (s) => +(/(?:\bhw|home\s?work|과제|숙제|problem\s*set|\bps|assig?n?ment|연습\s?문제|exercise|practice)\s*[#\-_.\]]?\s*0*(\d{1,2})(?!\d)/i.exec(s)?.[1] || 0);
const title = (s) => s.replace(/\s*[[(（][^\])）]*(deadline|due|마감|기한|까지)[^\])）]*[\])）]/gi, "").trim() || s;

/* ---------- a description on eTL → Markdown: paragraphs, lists, links, formulas; files and pictures apart ---------- */
function prose(html) {
  const files = [], put = (s) => plainText(s).replace(/([\\`*_$[\]<>])/g, "\\$1"), keep = [];
  const hold = (s) => `\u0001${keep.push(s) - 1}\u0002`;
  const file = (tag) => { const id = +(/\/files\/(\d+)/.exec(tag)?.[1] || 0); if (id && !files.includes(id)) files.push(id); return id; };
  let s = (html || "").replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
    .replace(/<img[^>]*data-equation-content="([^"]*)"[^>]*>/gi, (_, t) => hold(`$${plainText(t).trim()}$`))
    .replace(/<img[^>]*>/gi, (t) => { const id = file(t); return id ? hold(`![](file:${id})`) : ""; })
    .replace(/<a\s([^>]*)>([\s\S]*?)<\/a>/gi, (_, a, t) => {
      const name = put(t.replace(/<[^>]+>/g, "")).trim(), href = plainText(/href="([^"]*)"/i.exec(a)?.[1] || "");
      if (/\/files\/\d+/.test(a) && (!href || href.startsWith(HOST) || href.startsWith("/"))) { file(a); return hold(name); }
      return hold(/^https?:\/\//.test(href) ? `[${name || put(href)}](<${href.replace(/[<>\s]/g, "")}>)` : name);
    })
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, t) => hold(`$${plainText(t).trim()}$`))
    .replace(/(<li[^>]*>\s*)?<(p|div|h\d|table)\b[^>]*>/gi, (_, li) => li || "\n\n").replace(/<li[^>]*>/gi, `\n${hold("- ")}`).replace(/<\/(p|div|h\d|ul|ol|table)>/gi, "\n\n").replace(/<(br|\/tr|\/li)[^>]*>/gi, "\n").replace(/<\/t[dh]>/gi, "  ").replace(/<[^>]+>/g, "");
  s = put(s).replace(/[ \t\r\u00a0]+/g, " ").replace(/ *\n */g, "\n").replace(/^(\d+)\.(?=\s)/gm, "$1\\.").replace(/^([#+=-])/gm, "\\$1");
  s = s.replace(/\u0001(\d+)\u0002/g, (_, i) => keep[+i]).replace(/\n(?!\n|- )/g, "\n\n").replace(/\n{3,}/g, "\n\n").replace(/(^|\n)(- [^\n]*)\n\n(?=- )/g, "$1$2\n");
  s = s.replace(/[\w.+-]+@[\w-]+(\\?\.[\w-]+)+|\b01\d[-. ]?\d{3,4}[-. ]?\d{4}\b/g, "(eTL)"); // addresses of other people stay there
  return { text: s.trim(), files };
}

/* ---------- one course ---------- */
const NAME = (c) => `${c.term}/${c.id}`;
const folder = (c) => path.join(c.dir, "homework");
function store(c, h) {
  const { set, n, file, files, ...d } = h;
  put(file, Object.fromEntries(Object.entries(d).filter(([, v]) => v !== undefined && !(Array.isArray(v) && !v.length))));
}
const log = (h, entry) => { h.log = [...(h.log || []), { at: TODAY, ...entry }]; };

/** h.sheets = [{ id, name, size, at, page, picture }]. Only a picture in the teacher's text is fetched here: it is part of the
    text and goes with it. The sheets themselves are the teacher's: fetched for an answer (bring), never committed. */
const PICTURE = /\.(png|jpe?g|gif|webp)$/i;
const sheetFile = (c, h, s) => path.join(folder(c), "files", pad(h.n), clean(s.name).replace(/[\s#%&?+]+/g, "-"));
async function bring(c, h) {
  for (const s of h.sheets || []) {
    const to = sheetFile(c, h, s);
    if (s.picture || (fs.existsSync(to) && fs.statSync(to).size === s.size)) continue;
    const f = (await api(`courses/${c.etl}/files/${s.id}`, true)) || (await api(`files/${s.id}`, true)), wrong = f?.url ? await save(f, to, 5e7) : "closed";
    if (wrong) console.log(`${NAME(c)}/${h.n}  ${s.name}: ${wrong} → ${s.page}`);
  }
}
async function sheets(c, h, ids, known, first, shown = []) {
  const old = h.sheets || [], next = [];
  for (const id of ids) {
    const had = old.find((s) => s.id === id), f = known.get(id) || (await api(`courses/${c.etl}/files/${id}`, true)) || (await api(`files/${id}`, true));
    if (!f?.url) { if (had) next.push(had); continue; }
    if (had && had.at === f.updated_at) { next.push(had); continue; }
    const s = { id, name: f.display_name.normalize("NFC"), size: f.size, at: f.updated_at, page: `${HOST}/courses/${c.etl}/files/${id}` };
    if (shown.includes(id) && PICTURE.test(s.name)) { const to = `figures/${pad(h.n)}-${id}${path.extname(s.name).toLowerCase()}`; if (!(await save(f, path.join(folder(c), to), 6e5))) s.picture = to; }
    next.push(s);
    if (!first) log(h, { file: s.name });
  }
  for (const s of old) if (!next.some((x) => x.id === s.id)) {
    if (s.picture) fs.rmSync(path.join(folder(c), s.picture), { force: true });
    if (!next.some((x) => x.name === s.name)) log(h, { gone: s.name });
  }
  h.sheets = next;
}
/** What the person handed in, fetched once (GET) and again when it was handed in anew: the page shows it to the owner alone. */
async function handed(c, h, list = []) {
  if (!list.length || (h.mine || []).map((f) => f.id).join() === list.map((f) => f.id).join()) return;
  const dir = path.join(folder(c), "mine"), next = [];
  for (const [i, a] of list.entries()) {
    const file = `${pad(h.n)}-${i + 1}${path.extname(a.filename || a.display_name).toLowerCase()}`, wrong = await save(a, path.join(dir, file), 25 * 1048576);
    if (wrong) { console.log(`${NAME(c)}/${h.n}  ${a.display_name}: ${wrong}`); continue; }
    next.push({ id: a.id, name: a.display_name.normalize("NFC"), size: a.size, file });
  }
  const kept = new Set(next.map((f) => f.file));
  for (const f of (h.mine || []).flatMap((x) => [x.file, x.view]).filter(Boolean)) if (!kept.has(f)) fs.rmSync(path.join(dir, f), { force: true });
  h.mine = next;
}
const mark = (h) => sha(JSON.stringify([(h.text || "").replace(/\s+/g, " "), (h.sheets || []).map((s) => [s.name, s.size, s.at])]));
const when = (t) => (t ? t.replace("T", " ").slice(5) : "none");

async function sync(c) {
  const [as, ns, { files }] = await Promise.all([api(`courses/${c.etl}/assignments?include[]=submission`, true), notices(c.etl), courseFiles(c.etl)]);
  const known = new Map(files.map((f) => [f.id, f])), hw = c.homework, seenFile = path.join(folder(c), "seen.json");
  const fresh = !fs.existsSync(seenFile), seen = fresh ? {} : readJson(seenFile), before = JSON.stringify(seen), used = new Set();
  const add = (d) => { const n = (hw.at(-1)?.n || 0) + 1, h = { set: "homework", n, file: path.join(folder(c), `${pad(n)}.json`), files: {}, ...d }; hw.push(h); return h; };

  const list = (as || []).filter((a) => a.published !== false).sort((a, b) => ((a.due_at || a.created_at) < (b.due_at || b.created_at) ? -1 : 1));
  for (const a of list) {
    let h = hw.find((x) => x.etl === a.id);
    const types = a.submission_types || [], exam = EXAM.test(a.name), online = types.some((t) => /quiz|discussion|external/.test(t));
    if (!h && types.every((t) => /^(none|not_graded|on_paper)$/.test(t)) && (exam || !HOMEWORK.test(a.name))) continue; // a column for marks, not a task
    const first = !h, { text, files: ids } = prose(a.description);
    h ||= add({ title: title(a.name), etl: a.id, url: a.html_url, given: (a.unlock_at && a.unlock_at > a.created_at ? local(a.unlock_at) : local(a.created_at)).slice(0, 10),
      answer: HOMEWORK.test(a.name) && !exam && !online && !OTHER.test(a.name) && !/보고서|report/i.test(text), ...(exam ? { exam: true } : {}) });
    delete h.gone;
    const due = local(a.due_at), old = h.hash;
    // "due" may have been corrected by hand after a notice: only a change on eTL itself replaces it
    if (first) Object.assign(h, { due, etl_due: due });
    else if (h.etl_due !== due) { log(h, { due: [h.due || null, due || null] }); tell(c, `${NAME(c)}/${h.n}  ${h.title}  deadline ${when(h.due)} → ${when(due)}`); Object.assign(h, { due, etl_due: due }); }
    Object.assign(h, { until: a.lock_at && a.lock_at > (a.due_at || "") ? local(a.lock_at) : undefined, opens: a.unlock_at && Date.parse(a.unlock_at) > now ? local(a.unlock_at) : undefined, points: a.points_possible || undefined });
    const s = a.submission?.submitted_at;
    if (s && !h.submitted && !first) tell(c, `${NAME(c)}/${h.n}  ${h.title}  handed in`);
    h.submitted = local(s);
    if (s) await handed(c, h, a.submission.attachments);
    const attached = (h.notice && ns.find((x) => x.id === h.notice)?.attachments?.map((f) => f.id)) || (h.sheets || []).filter((x) => x.extra).map((x) => x.id);
    if (!(first && a.locked_for_user && !a.description && h.opens)) { await sheets(c, h, [...new Set([...ids, ...attached])], new Map([...known, ...ns.flatMap((x) => x.attachments || []).map((f) => [f.id, f])]), first, ids); h.text = text.split("\n\n").filter((p) => !h.sheets.some((x) => x.name === p.replace(/\\/g, "").trim())).join("\n\n") || undefined; }
    h.fresh = first; h.old = old;
  }
  if (as) for (const h of hw) if (h.etl && !h.gone && !list.some((a) => a.id === h.etl)) { h.gone = TODAY; tell(c, `${NAME(c)}/${h.n}  ${h.title}  is no longer on eTL`); }

  // notices: the sheet of an assignment that has none, and everything else that speaks of homework
  for (const h of hw) for (const s of h.sheets || []) used.add(s.id);
  for (const a of [...ns].sort((x, y) => (x.posted_at < y.posted_at ? -1 : 1))) {
    const key = `n${a.id}`, stamp = sha(a.title + words(a.message) + (a.attachments || []).map((f) => f.id + f.updated_at).join()), news = seen[key] !== stamp;
    if (!news) continue;
    const pdfs = (a.attachments || []).filter((f) => !SOLUTION.test(f.display_name + a.title)), h = number(a.title) && hw.find((x) => x.etl && number(x.title) === number(a.title) && !x.gone);
    if (h && pdfs.length && !h.sheets?.length) { seen[key] = stamp; h.notice = a.id; await sheets(c, h, pdfs.map((f) => f.id), new Map(pdfs.map((f) => [f.id, f])), h.fresh); pdfs.forEach((f) => used.add(f.id)); continue; }
    if (hw.some((x) => x.notice === a.id && x.etl)) { seen[key] = stamp; continue; } // read with its assignment
    if (hw.some((x) => x.notice === a.id)) tell(c, `${NAME(c)}/${hw.find((x) => x.notice === a.id).n}  its notice was changed: compare`);
    else if (!HOMEWORK.test(a.title + words(a.message)) || (fresh && now - Date.parse(a.posted_at) > RECENT)) continue;
    else if (MARKS.test(a.title)) continue;
    else if (SOLUTION.test(a.title) && !hw.some((x) => number(x.title) === number(a.title) && Object.keys(x.files).length)) continue; // the teacher's solution: only to compare with an answer
    seen[key] = stamp; // only what was told is remembered, so that seen.json changes only when there is something to do
    tell(c, `${NAME(c)}  notice ${a.id}  ${a.title}  ${kst(a.posted_at)}${(a.attachments || []).length ? `  [${a.attachments.map((f) => f.display_name).join(", ")}]` : ""}\n    ${words(a.message).replace(/\n/g, "\n    ").slice(0, 700)}`);
  }
  for (const f of files) {
    const key = `f${f.id}`, news = seen[key] !== f.updated_at;
    if (!news || used.has(f.id) || !HOMEWORK.test(f.display_name.replace(/_/g, " ")) || SOLUTION.test(f.display_name)) continue;
    seen[key] = f.updated_at;
    const h = number(f.display_name.replace(/_/g, " ")) && hw.find((x) => x.etl && !x.gone && number(x.title) === number(f.display_name.replace(/_/g, " ")));
    if (h && !h.sheets?.length) { await sheets(c, h, [f.id], known, h.fresh); for (const s of h.sheets) s.extra = true; } // stands in no description: kept by hand
    else if (!fresh || now - Date.parse(f.created_at) < RECENT) tell(c, `${NAME(c)}  file ${f.id}  ${f.display_name}  ${kst(f.created_at)}`);
  }
  for (const h of hw) {
    const { fresh: first, old } = h; delete h.fresh; delete h.old;
    if (h.etl) h.hash = mark(h);
    if (first) tell(c, `${NAME(c)}/${h.n}  ${h.title}  new, due ${when(h.due)}${h.submitted ? ", handed in" : ""}${h.exam ? "  (exam or quiz, never answered)" : h.answer ? "" : "  (no answer planned)"}`);
    else if (old && old !== h.hash) { tell(c, `${NAME(c)}/${h.n}  ${h.title}  the problems were changed`); if (!h.log?.some((l) => l.at === TODAY && (l.file || l.gone))) log(h, { text: true }); }
    store(c, h);
  }
  if (fresh || JSON.stringify(seen) !== before) put(seenFile, seen);
}

/* ---------- commands ---------- */
const site = loadSite(), course = (s) => { const [t, i] = s.split("/"); return site.terms.find((x) => x.id === t)?.courses.find((x) => x.id === i) || stop(`${s} is not a course of this site`); };
const flat = (s) => s.toLowerCase().replace(/^\d{4}-\d\s+|\(\d+\)\s*$/g, "").replace(/[^a-z0-9가-힣]/g, "");
function link(c, id) { c.etl = id; const f = path.join(c.dir, "course.json"), d = readJson(f); d.etl = id; fs.writeFileSync(f, JSON.stringify(d, null, 2) + "\n"); }

if (args[0] === "start") {
  const [t, i, n] = (args[1] || "").split("/"), c = course(`${t}/${i}`), h = c.homework.find((x) => x.n === +n) || stop(`${args[1]}: no such homework`);
  await bring(c, h);
  for (const l of c.languages) {
    const f = h.file.replace(/json$/, `${l}.md`);
    if (fs.existsSync(f)) { // the sheet was changed: the answer stays and gets the new mark once it is corrected
      console.log(`${path.relative(ROOT, f)} exists → correct it, then "for: ${h.hash}"`);
      continue;
    }
    fs.writeFileSync(f, `---\ntitle: \nfor: ${h.hash}\n---\n\n\n\n::: problem \n\n:::\n\n::: solution a\n**${l === "ko" ? "풀이 방향" : "Approach"}.** \n\n**${l === "ko" ? "답" : "Answer"}.** \n\n**${l === "ko" ? "결과의 뜻" : "Meaning"}.** \n:::\n`);
    console.log(path.relative(ROOT, f));
  }
  process.exit(0);
}
if (args[0] === "add") {
  const c = course(args[1] || ""), [kind, id, due] = [args[2], +args[3], args[4]];
  if (!c.etl || !["notice", "file"].includes(kind) || !id || (due && !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(due))) stop("npm run hw -- add <term>/<id> <notice|file> <eTL number> [YYYY-MM-DDTHH:MM]");
  if (c.homework.some((h) => h[kind] === id)) stop("this one is there already");
  const n = (c.homework.at(-1)?.n || 0) + 1, h = { set: "homework", n, file: path.join(folder(c), `${pad(n)}.json`), files: {} };
  if (kind === "notice") {
    const a = (await notices(c.etl)).find((x) => x.id === id) || stop(`no notice ${id} in this course`), p = prose(a.message);
    Object.assign(h, { title: title(a.title), notice: id, url: a.html_url || `${HOST}/courses/${c.etl}/discussion_topics/${id}`, given: local(a.posted_at).slice(0, 10), answer: true, due, text: p.text || undefined });
    const pdfs = a.attachments || [];
    await sheets(c, h, [...new Set([...p.files, ...pdfs.map((f) => f.id)])], new Map(pdfs.map((f) => [f.id, f])), true, p.files);
  } else {
    const f = (await api(`courses/${c.etl}/files/${id}`, true)) || stop(`no file ${id} in this course`);
    Object.assign(h, { title: f.display_name.replace(/\.[a-z]+$/i, ""), from: id, url: `${HOST}/courses/${c.etl}/files/${id}`, given: local(f.created_at).slice(0, 10), answer: true, due });
    await sheets(c, h, [id], new Map([[id, f]]), true);
  }
  h.hash = mark(h);
  store(c, h);
  console.log(`${path.relative(ROOT, h.file)}  ${h.title}  due ${when(h.due)}`);
  process.exit(0);
}

if (args.length) await api("users/self"); // says so when the token has expired
const wanted = args.length ? args.map(course) : site.terms[0]?.courses || [];
if (!args.length && site.terms[0]) {
  // courses of this term on eTL that the site does not know yet
  const term = site.terms[0].id, theirs = (await myCourses()).filter((c) => termOf(c) === term && !wanted.some((w) => w.etl === c.id));
  for (const t of theirs) {
    const hit = wanted.filter((w) => !w.etl && [w.name, w.name_en].filter(Boolean).some((n) => flat(n) === flat(t.name)));
    if (hit.length === 1) { link(hit[0], t.id); tell(0, `${NAME(hit[0])} is eTL ${t.id} (${t.name})`); }
    else if (!(site.etl_skip || []).includes(t.id)) tell(0, `course ${t.id}  ${t.name}  is on eTL but not on the site`);
  }
  if (!theirs.length && !wanted.some((w) => w.etl)) { console.log(`nothing new: no course of ${term} on eTL yet`); process.exit(0); }
}
await Promise.all(wanted.filter((c) => c.etl).map(sync));
const todo = wanted.flatMap((c) => loadCourse(c.term, c.id).homework.map((h) => ({ c, h, s: homeworkState(h, now) }))).filter((x) => isOpen(x.h, now) && ["wait", "changed"].includes(x.s)).sort((a, b) => ((a.h.due || "9") < (b.h.due || "9") ? -1 : 1));
const lines = [0, ...wanted].flatMap((c) => say.get(c) || []);
if (lines.length) console.log(lines.join("\n"));
for (const { c, h } of todo) await bring(c, h);
for (const { c, h, s } of todo) console.log(`${s === "wait" ? "ANSWER" : "CORRECT THE ANSWER"} ${NAME(c)}/${h.n}  ${h.title}, due ${when(h.due)}: ${(h.sheets || []).map((x) => path.relative(ROOT, x.picture ? path.join(folder(c), x.picture) : sheetFile(c, h, x))).join(", ") || path.relative(ROOT, h.file)}`);
if (!lines.length && !todo.length) console.log(written ? "small changes only (points, opening time): publish them" : "nothing new");
