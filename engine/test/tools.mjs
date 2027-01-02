// node engine/test/tools.mjs    The questions about the parts of a site, a mock exam and a cheat sheet as PDF, and LaTeX notes
// where TeX is on the computer. Everything in a folder of its own.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { ENGINE } from "../config.mjs";
import { FEATURES } from "../features.mjs";
import { openPdf, readLines } from "../scan-book.mjs";

const root = fs.mkdtempSync(path.join(os.tmpdir(), "tools-")), run = (f, ...a) => { const r = spawnSync(process.execPath, [path.join(ENGINE, f), ...a], { env: { ...process.env, NOTES_ROOT: root }, encoding: "utf8" }); return { code: r.status, out: r.stdout + r.stderr }; };
const site = () => JSON.parse(fs.readFileSync(path.join(root, "site.json"), "utf8")), at = (...p) => path.join(root, "courses/2027-1/mech", ...p), text = (f) => readLines(openPdf(f)).map((l) => l.text).join("\n");
fs.writeFileSync(path.join(root, "site.json"), JSON.stringify({ name: "강의노트", origin: "https://example.pages.dev", access: "invite", domain: "example.ac.kr", languages: ["ko"], terms: [] }));
run("new.mjs", "course", "2027-1", "mech", "일반역학", "Classical Mechanics");

// 1. every part is asked about once, in both languages; an answer stays; what stands on a part that is off is off
let r = run("features.mjs"); assert.equal((r.out.match(/NOT ASKED/g) || []).length, FEATURES.length); assert(FEATURES.every((f) => r.out.includes(f.ko) && r.out.includes(f.en) && r.out.includes(f.then)));
run("features.mjs", "signin=off", "english=on", "answers=on"); assert.equal(site().access, "open"); assert.deepEqual(site().languages, ["ko", "en"]);
r = run("features.mjs"); assert.match(r.out, /on, but {2} +answers {2}needs signin/); assert.equal((r.out.match(/NOT ASKED/g) || []).length, FEATURES.length - 3); assert.equal(run("features.mjs", "cheese=on").code, 1);
run("features.mjs", ...FEATURES.map((f) => `${f.id}=on`)); assert.match(run("features.mjs").out, /everything is chosen/); assert.equal(run("check.mjs").code, 0);
console.log("ok  the parts of a site");

// 2. paper: the sheet without a word of the solutions, and the one with them
fs.mkdirSync(at("exam")); const mock = at("exam/mock-1.ko.md");
fs.writeFileSync(mock, "---\ntitle: 모의고사 1\nsub: 75분\n---\n\n답에는 단위를 적는다.\n\n::: problem 수레 {#prob:a}\n질량 $m$인 수레의 진동수를 구한다.\n:::\n\n::: solution a\n$$\nm\\ddot x=-kx \\label{eq:m}\n$$\n비밀 풀이는 \\eqref{eq:m}을 쓴다.\n:::\n\n::: solution b\n**답.** 3.2 Hz\n:::\n");
r = run("print.mjs", mock); assert.equal(r.code, 0, r.out); const a = text(at("exam/mock-1.ko.pdf")), b = text(at("exam/mock-1.ko-solutions.pdf"));
assert.match(a, /수레의 진동수/); assert(!/비밀|3\.2/.test(a)); assert.match(b, /비밀 풀이는/); assert.match(b, /풀이 \(b\)/);
const sheet = at("exam/sheet.ko.md"), box = (i) => `## §${i}.1 상자 ${i}\n\n$$\nF=\\frac{a}{b}\n$$\n\n- 첫째\n- 둘째는 조금 길게 써서 줄이 바뀌는 것을 본다. 그래도 상자 안에 있다.\n`;
fs.writeFileSync(sheet, `---\ntitle: 치팅시트\n---\n\n## 헷갈리는 것\n\n- 부호\n\n${Array.from({ length: 40 }, (_, i) => box(i + 1)).join("\n")}`);
r = run("print.mjs", sheet, "--sheet"); assert.equal(r.code, 0, r.out); assert.match(r.out, /columns filled: 9\d%/); assert.match(text(at("exam/sheet.ko.pdf")), /상자 40/);
fs.appendFileSync(sheet, `\n## 넘친다\n\n${Array.from({ length: 90 }, () => "- 줄").join("\n")}\n`); assert.match(run("print.mjs", sheet, "--sheet").out, /runs over/);
fs.writeFileSync(sheet, "---\ntitle: 틀린 식\n---\n\n## 하나\n\n$\\nix{a}$\n"); assert.equal(run("print.mjs", sheet, "--sheet").code, 1);
console.log("ok  mock exam and cheat sheet");

// 3. LaTeX notes
let tex = true; try { execFileSync("xelatex", ["--version"], { stdio: "ignore" }); } catch { tex = false; console.log("no XeLaTeX here: latex was not tried"); }
if (tex) {
  const cj = JSON.parse(fs.readFileSync(at("course.json"), "utf8")); cj.languages = ["ko", "en"]; fs.writeFileSync(at("course.json"), JSON.stringify(cj));
  run("latex.mjs", "new", "2027-1/mech"); r = run("latex.mjs", "2027-1/mech"); assert.equal(r.code, 0, r.out); assert.match(r.out, /^ok$/m); assert.match(text(at("pdf/Notes-KO.pdf")), /일반역학/);
  assert.equal(JSON.parse(fs.readFileSync(at("course.json"), "utf8")).pdfs[0].en, "Notes-EN.pdf"); assert.match(fs.readFileSync(at("pdf/Notes-KO.tex"), "utf8"), /\\newcommand\{\\avg\}[\s\S]*\\begin\{document\}/); assert.equal(run("check.mjs").code, 0);
  const ko = at("latex/notes-ko.tex"), was = fs.readFileSync(ko, "utf8"); fs.writeFileSync(ko, was.replace("식~\\eqref{eq:var}은", "식~\\eqref{eq:var}는").replace("\\label{eq:diffeq}", "\\label{eq:other}"));
  r = run("latex.mjs", "2027-1/mech"); assert.equal(r.code, 1); assert.match(r.out, /\(1\)는 → 은/); assert.match(r.out, /eq:diffeq undefined/); assert.match(r.out, /eq:other is only in notes-ko/);
  fs.writeFileSync(ko, was.replace("\\begin{definition}", "\\begin{definition}\\nix")); assert.match(run("latex.mjs", "2027-1/mech").out, /Undefined control sequence/);
  console.log("ok  LaTeX notes");
}
fs.rmSync(root, { recursive: true, force: true });
