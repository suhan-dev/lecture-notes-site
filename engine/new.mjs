// npm run new -- term 2027-2
// npm run new -- course <term> <id> "이름" ["English name"]
// npm run new -- lecture <term>/<id> <YYYY-MM-DD>
// npm run new -- problems <term>/<id>
import fs from "node:fs";
import path from "node:path";
import { ROOT, readJson, loadCourse, termRank } from "./config.mjs";

const [kind, ...a] = process.argv.slice(2);
const siteFile = path.join(ROOT, "site.json");
const save = (f, d) => fs.writeFileSync(f, JSON.stringify(d, null, 2) + "\n");
const stop = (m) => { console.log(m); process.exit(1); };
const site = readJson(siteFile);

function addTerm(id) {
  if (!/^\d{4}-[12SW]$/.test(id || "")) stop("term id → 2027-1, 2027-S (summer), 2027-2 or 2027-W (winter)");
  if (!site.terms.some((t) => t.id === id)) {
    site.terms.push({ id, courses: [] });
    site.terms.sort((x, y) => (termRank(x.id) < termRank(y.id) ? 1 : -1)); // newest first: the first term is the current one
    save(siteFile, site);
    console.log(`term ${id} added`);
  }
  return site.terms.find((t) => t.id === id);
}

if (kind === "term") addTerm(a[0]);
else if (kind === "course") {
  const [term, id, name, name_en] = a;
  if (!name || !/^[a-z0-9-]+$/.test(id)) stop('npm run new -- course <term> <id: a-z 0-9 -> "이름" ["English name"]');
  const t = addTerm(term), dir = path.join(ROOT, "courses", term, id);
  if (fs.existsSync(path.join(dir, "course.json"))) stop(`courses/${term}/${id} exists already`);
  fs.mkdirSync(path.join(dir, "sources"), { recursive: true });
  save(path.join(dir, "course.json"), { name, ...(name_en ? { name_en } : {}), prof: "", languages: site.languages || ["ko"] });
  fs.writeFileSync(path.join(dir, "notation.md"), "Symbols of this course, one a line: $symbol$, meaning (Korean, English), lecture. Not on the site.\n\n");
  if (!t.courses.includes(id)) t.courses.push(id);
  save(siteFile, site);
  console.log(`courses/${term}/${id}/course.json written. Next: prof in it, figure.svg beside it (guide/figures.md)`);
} else if (kind === "lecture" || kind === "problems") {
  const set = kind === "lecture" ? "notes" : "problems", [term, id] = (a[0] || "").split("/");
  if (!id) stop(`npm run new -- ${kind} <term>/<id>${kind === "lecture" ? " <YYYY-MM-DD>" : ""}`);
  if (set === "notes" && !/^\d{4}-\d\d-\d\d$/.test(a[1] || "")) stop("give the day of the class as YYYY-MM-DD");
  const c = loadCourse(term, id), n = String((c[set].at(-1)?.n || 0) + 1).padStart(2, "0"), dir = path.join(c.dir, set);
  fs.mkdirSync(path.join(dir, "figures"), { recursive: true });
  for (const l of c.languages) {
    const f = path.join(dir, `${n}.${l}.md`);
    fs.writeFileSync(f, set === "notes"
      ? `---\ntitle: \ndate: ${a[1]}\n---\n\n\n\n## \n\n\n\n## ${l === "ko" ? "요약" : "Summary"}\n\n- \n`
      : `---\ntitle: \n---\n\n\n\n## \n\n::: problem \n\n:::\n\n::: solution\n\n:::\n`);
    console.log(path.relative(ROOT, f));
  }
} else stop('npm run new -- term | course | lecture | problems   (guide/course.md, guide/notes.md)');
