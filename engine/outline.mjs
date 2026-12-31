// npm run outline -- <term>/<id>    Titles, sections and labels of every lecture: read this instead of the lectures.
import fs from "node:fs";
import path from "node:path";
import { SETS, homeworkState, loadCourse } from "./config.mjs";
import { parse } from "./md.mjs";

const [term, id] = (process.argv[2] || "").split("/");
if (!id) { console.log("npm run outline -- <term>/<id>"); process.exit(1); }
const c = loadCourse(term, id), lang = c.languages[0];
console.log(`${c.name} [${c.languages.join(", ")}]${c.etl ? ` eTL ${c.etl}` : ""}`);
for (const set of SETS) for (const d of c[set]) {
  const doc = parse(d.files[lang] || Object.values(d.files)[0], { n: d.n, lang });
  console.log(`\n${set}/${String(d.n).padStart(2, "0")}  ${doc.meta.title}  ${doc.meta.date || ""}`);
  for (const h of doc.heads) if (!h.summary) console.log(`${h.level === 3 ? "  " : ""}${h.num} ${h.text}`);
  const l = [...doc.labels].map(([k, v]) => `${k} ${v.num}`);
  if (l.length) console.log(`labels: ${l.join(", ")}`);
}
if (c.homework.length) console.log("");
for (const h of c.homework) console.log(`homework/${String(h.n).padStart(2, "0")}  ${h.title}  due ${h.due || "not set"}  answer: ${homeworkState(h)}`);
const n = path.join(c.dir, "notation.md");
if (fs.existsSync(n)) console.log(`\n${fs.readFileSync(n, "utf8").trim()}`);
