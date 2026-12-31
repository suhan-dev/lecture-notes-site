// npm run etl                                 my courses on eTL, with their numbers
// npm run etl -- <term>/<id> [eTL number]     download what is new into courses/<term>/<id>/sources/etl/ (never committed)
// Reads only (engine/lms.mjs).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { ROOT, readJson, termRank } from "./config.mjs";
import { api, clean, courseFiles, kst, myCourses, notices, save, stop, termOf, words } from "./lms.mjs";

const [where, number] = process.argv.slice(2);
if (!where) {
  const all = (await myCourses()).map((c) => ({ ...c, t: termOf(c) })).filter((c) => c.t).sort((a, b) => (termRank(a.t) < termRank(b.t) ? 1 : -1));
  const last = [...new Set(all.map((c) => c.t))].slice(0, 2);
  for (const c of all) if (last.includes(c.t)) console.log(`${c.id}  ${c.name}  ${c.t}`);
  process.exit(0);
}
const dir = path.join(ROOT, "courses", ...where.split("/")), cj = path.join(dir, "course.json");
if (!fs.existsSync(cj)) stop(`${where} is not a course of this site → npm run new -- course`);
const course = readJson(cj);
if (number && course.etl !== +number) { course.etl = +number; fs.writeFileSync(cj, JSON.stringify(course, null, 2) + "\n"); }
const id = course.etl || stop("which eTL course? → npm run etl, then npm run etl -- <term>/<id> <number>");
const out = path.join(dir, "sources/etl"), stateFile = path.join(out, ".state.json");
fs.mkdirSync(out, { recursive: true });
const state = fs.existsSync(stateFile) ? readJson(stateFile) : {}, fresh = [];

const { files, open } = await courseFiles(id);
const get = async (f) => {
  const name = clean(f.display_name), to = path.join(out, name), stamp = `${f.updated_at} ${f.size}`;
  if (!f.url || (state[f.id] === stamp && fs.existsSync(to))) return;
  const wrong = await save(f, to, 3e8);
  if (!wrong) state[f.id] = stamp;
  fresh.push(`${name}  ${(f.size / 1e6).toFixed(1)} MB  ${kst(f.updated_at)}${wrong ? `  ${wrong}, not downloaded` : ""}`);
};
const queue = [...files];
await Promise.all([1, 2, 3, 4].map(async () => { while (queue.length) await get(queue.shift()); }));
// notices and assignments as one text file each, newest first
const news = (await notices(id)).map((a) => ({ id: `n${a.id}`, at: a.posted_at, title: a.title, text: words(a.message) }));
const work = ((await api(`courses/${id}/assignments`, true)) || []).map((a) => ({ id: `a${a.id}`, at: a.due_at || a.created_at, title: a.title || a.name, text: `${a.due_at ? `due ${kst(a.due_at)}\n` : ""}${words(a.description)}` }));
for (const [file, items] of [["notices.md", news], ["assignments.md", work]]) {
  for (const i of items) { const s = crypto.createHash("sha1").update(i.title + i.text).digest("hex").slice(0, 10); if (state[i.id] !== s) { state[i.id] = s; fresh.push(`${file}: ${i.title}  ${kst(i.at)}`); } }
  if (items.length) fs.writeFileSync(path.join(out, file), items.sort((a, b) => (a.at < b.at ? 1 : -1)).map((i) => `## ${i.title}\n${kst(i.at)}\n\n${i.text}\n`).join("\n"));
}
fs.writeFileSync(stateFile, JSON.stringify(state));
console.log(fresh.length ? `new in ${path.relative(ROOT, out)}/\n${fresh.join("\n")}` : "nothing new");
if (!open) console.log("the Files tab is closed: only files linked in modules are here");
