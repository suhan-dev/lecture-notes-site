// node engine/test/content.mjs <empty folder>    A copy of the template with one open course with homework, one private course and one book, built, for door.mjs.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { ROOT } from "../config.mjs";

const out = path.resolve(process.argv[2]), run = (...a) => execFileSync(process.execPath, a, { cwd: out, stdio: "inherit" });
execFileSync(process.execPath, [path.join(ROOT, "engine/template.mjs"), out]);
fs.symlinkSync(path.join(ROOT, "node_modules"), path.join(out, "node_modules"));
for (const [id, name] of [["mechanics", "일반역학"], ["secret", "비밀 과목"]]) {
  run("engine/new.mjs", "course", "2027-1", id, name);
  const dir = path.join(out, "courses/2027-1", id, "notes");
  fs.cpSync(path.join(out, "guide/example/figures"), path.join(dir, "figures"), { recursive: true });
  fs.copyFileSync(path.join(out, "guide/example/01.ko.md"), path.join(dir, "01.ko.md"));
}
const edit = (f, change) => { const p = path.join(out, f), d = JSON.parse(fs.readFileSync(p, "utf8")); change(d); fs.writeFileSync(p, JSON.stringify(d)); };
edit("courses/2027-1/secret/course.json", (d) => { d.private = true; });
edit("site.json", (d) => { d.books = ["sk3"]; d.features = { sync: true }; });
edit("courses/2027-1/mechanics/course.json", (d) => { d.textbooks = [{ id: "sk3", name: "공개 교재" }, { id: "open", name: "둘째 교재" }]; });
edit("courses/2027-1/secret/course.json", (d) => { d.textbooks = [{ id: "hidden", name: "비밀 과목의 교재" }]; });
// homework of the open course: the owner alone may see it
const hw = path.join(out, "courses/2027-1/mechanics/homework");
fs.mkdirSync(path.join(hw, "mine"), { recursive: true });
fs.writeFileSync(path.join(hw, "mine/01-1.pdf"), "HWSECRET");
fs.writeFileSync(path.join(hw, "01.json"), JSON.stringify({ title: "HWSECRET", url: "https://example.org/1", given: "2027-03-02", answer: true, due: "2099-03-05T23:59", hash: "a1", text: "HWSECRET 안내", submitted: "2027-03-04T10:00", mine: [{ id: 1, name: "HWSECRET.pdf", size: 8, file: "01-1.pdf" }] }));
fs.writeFileSync(path.join(hw, "01.ko.md"), "---\ntitle: 시험\nfor: a1\n---\n\nHWSECRET을 다룬다.\n\n::: problem 하나 {#prob:1}\nShow it — now.\n:::\n\n::: translation\n보여라.\n:::\n\n::: solution a\n**풀이 방향.** \\eqref{1:eq:motion}을 쓴다.\n\n**답.** 하나이다.\n:::\n\n::: solution b\n**풀이 방향.** 같다.\n\n**답.** 둘이다.\n\n**확인할 곳.** 부호를 확인할 것.\n\n**결과의 뜻.** HWSECRET이다.\n:::\n");
const book = path.join(out, "books/sk3");
fs.mkdirSync(path.join(book, "site"), { recursive: true });
fs.writeFileSync(path.join(book, "book.json"), JSON.stringify({ name: "잠긴 책" }));
fs.writeFileSync(path.join(book, "site/index.html"), "BOOKSECRET");
fs.writeFileSync(path.join(book, "site/a.png"), "PNGSECRET");
run("engine/check.mjs");
run("engine/build.mjs");
