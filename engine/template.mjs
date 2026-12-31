// node engine/template.mjs <empty folder>    Writes a copy of this repository without any course: the template for others.
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./config.mjs";

const out = path.resolve(process.argv[2] || "");
if (!process.argv[2] || (fs.existsSync(out) && fs.readdirSync(out).some((f) => f !== ".git"))) { console.log("node engine/template.mjs <empty folder>"); process.exit(1); }
fs.mkdirSync(out, { recursive: true });
const OURS = ["functions/api/translate.js", "engine/test/translate.mjs"].map((f) => path.join(ROOT, f)); // goes with a book of this site's owner
for (const f of ["engine", "guide", "functions", "AGENTS.md", "CLAUDE.md", "README.md", "package.json", "package-lock.json", ".gitignore", ".nvmrc"]) {
  if (fs.existsSync(path.join(ROOT, f))) fs.cpSync(path.join(ROOT, f), path.join(out, f), { recursive: true, filter: (p) => !OURS.includes(p) });
}
fs.copyFileSync(path.join(ROOT, "engine/LICENSE"), path.join(out, "LICENSE")); // at the top as well, where GitHub looks for it
fs.writeFileSync(path.join(out, "site.json"), JSON.stringify({ name: "강의노트", origin: "https://example.pages.dev", access: "invite", domain: "snu.ac.kr", languages: ["ko"], terms: [] }, null, 2) + "\n");
console.log(out);
