// node engine/test/hw.mjs    engine/hw.mjs against a made-up Canvas: new, changed, handed in and vanished homework, and what is never answered.
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { execFile, execFileSync } from "node:child_process";
import { ROOT } from "../config.mjs";

const day = (n) => new Date(Math.floor(Date.now() / 6e4) * 6e4 + n * 864e5).toISOString(), asked = [], fetched = [];
const E = { courses: [], assignments: [], announcements: [], files: [] };
const server = http.createServer((q, s) => {
  const u = new URL(q.url, base), p = u.pathname.replace("/api/v1/", ""), send = (d) => { s.setHeader("Content-Type", "application/json"); s.end(JSON.stringify(d)); };
  if (u.pathname.startsWith("/store/")) { fetched.push([u.pathname, q.headers.authorization]); return s.end("x".repeat(10)); }
  asked.push([q.method, p, q.headers.authorization]);
  const m = /^courses\/7\/(assignments|files|modules)(?:\/(\d+))?$/.exec(p);
  if (p === "courses") return send(E.courses);
  if (p === "announcements") return send(E.announcements);
  if (m?.[2]) { const f = E.files.find((x) => x.id === +m[2]); if (f) return send(f); }
  else if (m) return send(E[m[1]] || []);
  s.statusCode = 404; send({});
}).listen(0, "127.0.0.1");
await new Promise((r) => server.on("listening", r));
const base = `http://127.0.0.1:${server.address().port}`, root = fs.mkdtempSync(path.join(os.tmpdir(), "hw-"));
execFileSync(process.execPath, [path.join(ROOT, "engine/template.mjs"), root]);
fs.writeFileSync(path.join(root, "site.json"), JSON.stringify({ name: "x", origin: "https://example.pages.dev", lms: base, terms: [{ id: "2027-1", courses: ["qm1"] }] }));
const dir = path.join(root, "courses/2027-1/qm1"), at = (f) => path.join(dir, "homework", f), json = (n) => JSON.parse(fs.readFileSync(at(`0${n}.json`), "utf8"));
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, "course.json"), JSON.stringify({ name: "양자역학 1", figure: "qm1" }));
const env = { ...process.env, NOTES_ROOT: root, ETL_TOKEN: "T", HTTPS_PROXY: "", https_proxy: "" };
const run = (...a) => new Promise((ok, no) => execFile(process.execPath, [path.join(ROOT, "engine/hw.mjs"), ...a], { env }, (e, out, bad) => (bad || (e && !out) ? no(new Error(bad || e)) : ok(out.trim()))));
const file = (id, name, more = {}) => ({ id, display_name: name, size: 10, updated_at: day(-1), created_at: day(-1), url: `${base}/store/${id}`, ...more });
const task = (id, name, more = {}) => ({ id, name, html_url: `${base}/courses/7/assignments/${id}`, created_at: day(-1), due_at: day(5), submission_types: ["online_upload"], description: "", submission: {}, ...more });

try {
  assert.match(await run(), /^nothing new: no course of 2027-1/);

  E.courses = [{ id: 7, name: "2027-1 양자역학1(001)", term: { name: "2027년 1학기" } }, { id: 8, name: "다른 과목", term: { name: "2027년 1학기" } }, { id: 9, name: "옛 과목", term: { name: "2026년 2학기" } }];
  E.files = [file(1, "ps1.pdf"), file(2, "fig.png")];
  E.assignments = [
    task(11, "Homework 1 (due Friday)", { points_possible: 10, description: `<p>Solve \\(x^2=1\\).&nbsp;Ask ta@snu.ac.kr.</p><img src="${base}/courses/7/files/2/preview"><p><a class="instructure_file_link" href="${base}/courses/7/files/1?wrap=1">ps1.pdf</a></p>` }),
    task(12, "중간고사", { due_at: day(6) }), task(13, "과제 2 실험 보고서", { due_at: day(7) }), task(14, "Homework 0", { due_at: day(-1) }), task(15, "Take-home exam", { due_at: day(8) }),
  ];
  let out = await run();
  assert.match(out, /qm1 is eTL 7/); assert.match(out, /course 8 {2}다른 과목/); assert.doesNotMatch(out, /옛 과목/);
  assert.equal(out.match(/^ANSWER/gm).length, 1); assert.match(out, /ANSWER 2027-1\/qm1\/2 {2}Homework 1, due .*homework\/files\/02\/ps1\.pdf/);
  assert.match(out, /중간고사 .*never answered/); assert.match(out, /Take-home exam .*never answered/); assert.match(out, /보고서 .*no answer planned/);
  const h = json(2);
  assert.equal(h.title, "Homework 1"); assert.match(h.text, /\$x\^2=1\$/); assert(!/@|ps1\.pdf/.test(h.text)); assert.equal(h.sheets.find((s) => s.id === 2).picture, "figures/02-2.png");
  assert(fs.existsSync(at("figures/02-2.png")) && fs.existsSync(at("files/02/ps1.pdf")) && !fs.existsSync(at("files/01")));

  // an answer ends the work; the run is over when nothing has changed
  E.courses.length = 1;
  await run("start", "2027-1/qm1/2"); assert.match(fs.readFileSync(at("02.ko.md"), "utf8"), new RegExp(`for: ${h.hash}`));
  fs.rmSync(at("files"), { recursive: true }); // a fresh clone has no sheets
  const n = fetched.length; assert.equal(await run(), "nothing new"); assert.equal(fetched.length, n);

  // deadline, sheet, a notice that is homework by itself, a new sheet for an assignment without one
  E.assignments[0].due_at = day(6); E.files[0] = file(1, "ps1.pdf", { size: 11, updated_at: day(0) });
  E.announcements = [{ id: 21, title: "숙제 5 안내", message: "<p>교재 3.2</p>", posted_at: day(0), attachments: [file(3, "hw5.pdf")] }, { id: 22, title: "휴강", message: "", posted_at: day(0) }];
  out = await run();
  assert.match(out, /deadline .* → /); assert.match(out, /problems were changed/); assert.match(out, /CORRECT THE ANSWER 2027-1\/qm1\/2/); assert.match(out, /notice 21/); assert.doesNotMatch(out, /휴강/);
  assert(json(2).log.some((l) => l.due) && json(2).log.some((l) => l.file === "ps1.pdf"));
  E.files.push(file(3, "hw5.pdf"));
  assert.match(await run("add", "2027-1/qm1", "notice", "21", "2027-06-01T23:59"), /06\.json/); assert.equal(json(6).due, "2027-06-01T23:59");

  // handed in and vanished: no answer any more
  E.assignments[0].submission = { submitted_at: day(0), attachments: [file(31, "내 답.pdf", { filename: "a.pdf" }), file(32, "code.ZIP", { filename: "code.ZIP" })] }; E.assignments.splice(2, 1);
  out = await run();
  assert.match(out, /Homework 1 {2}handed in/); assert.match(out, /no longer on eTL/); assert.doesNotMatch(out, /CORRECT/); assert.match(out, /ANSWER 2027-1\/qm1\/6/);
  // what was handed in comes along, once; handed in anew it replaces the earlier files
  const sent = [1, 2, 3].find((n) => json(n).mine), nn = `0${sent}`, got = () => fetched.filter(([p]) => /\/3\d$/.test(p)).length;
  assert.deepEqual(json(sent).mine.map((f) => [f.name, f.file]), [["내 답.pdf", `${nn}-1.pdf`], ["code.ZIP", `${nn}-2.zip`]]); assert(fs.existsSync(at(`mine/${nn}-2.zip`)));
  await run(); assert.equal(got(), 2);
  E.assignments[0].submission = { submitted_at: day(0), attachments: [file(33, "new.pdf", { filename: "new.pdf" })] };
  await run(); assert.equal(got(), 3); assert.deepEqual(json(sent).mine.map((f) => f.id), [33]); assert(!fs.existsSync(at(`mine/${nn}-2.zip`)));

  assert(asked.every(([m, , a]) => m === "GET" && a === "Bearer T")); assert(fetched.every(([, a]) => !a), "the token went to the file store");
  console.log("ok, homework");
} finally { server.close(); fs.rmSync(root, { recursive: true, force: true }); }
