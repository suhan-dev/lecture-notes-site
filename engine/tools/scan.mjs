// node engine/tools/scan.mjs <folder> [name …]    Before a repository is made public: looks through every file, and through the
// commit messages when it is a git repository, for things that must not leave this computer. Names given on the command line are
// looked for as well (your own name, a nickname, a GitHub account). Prints what it finds and the place, or "ok, nothing found".
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const dir = path.resolve(process.argv[2] || ".");
const own = process.argv.slice(3).filter(Boolean);
const SKIP = new Set(["node_modules", ".git", "dist", ".wrangler", "preview"]);
const MATERIAL = /\.(pdf|docx?|pptx?|hwpx?|xlsx?|zip|mp4|m4a|mp3)$/i;

const LOOK = [
  ["an address", /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, (m) => !/example\.(com|org)|@media|@import|@keyframes|@types|@[a-z-]+\/[a-z]/.test(m)],
  ["a student number", /\b2\d{3}-?\d{5}\b/g],
  ["a key or a token", /\b(sk-[A-Za-z0-9_-]{16,}|AIza[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{20,}|xox[baprs]-[A-Za-z0-9-]{10,}|eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,})/g],
  ["something that looks like an id", /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b|\b[0-9a-f]{32}\b/g, (m) => !/^0+$|^(f)+$/i.test(m)],
  ["an address of a deployed site", /\b[a-z0-9-]+\.pages\.dev\b/g, (m) => !/^example\./.test(m)],
  ["a link to a conversation", /https?:\/\/claude\.ai\/[A-Za-z0-9/_?=&.-]+/g],
  ["a phone number", /\b01[016-9]-?\d{3,4}-?\d{4}\b/g],
];

// values the site itself writes down as examples, so that the real ones stand out
const MADEUP = /0000|1111|example|^(owner|guest|stranger|other|second|third|ta|kim|a|you|me)@|^sk-(ant|proj)-(owner|guest|bad)/i;
const found = [], made = [];
const say = (where, what, hit) => {
  const line = `${where}  ${what}: ${hit.length > 80 ? `${hit.slice(0, 80)}…` : hit}`;
  const fake = MADEUP.test(hit) || where.startsWith("engine/test/") || where.startsWith("engine\\test\\");
  if ((fake ? made : found).length < 200) (fake ? made : found).push(line);
};

function look(where, text) {
  for (const [what, re, fine] of LOOK) for (const m of text.matchAll(re)) if (!fine || fine(m[0])) say(where, what, m[0]);
  for (const n of own) { const re = new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"); if (re.test(text)) say(where, "a name of yours", n); }
}

(function walk(d) {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    if (SKIP.has(f.name)) continue;
    const p = path.join(d, f.name), where = path.relative(dir, p) || f.name;
    if (f.isDirectory()) { walk(p); continue; }
    if (MATERIAL.test(f.name)) { say(where, "course material or a recording", f.name); continue; }
    const buf = fs.readFileSync(p);
    if (buf.includes(0)) continue; // not text
    look(where, buf.toString("utf8"));
  }
})(dir);

if (fs.existsSync(path.join(dir, ".git"))) {
  const log = execFileSync("git", ["-C", dir, "log", "--format=%an <%ae>%n%s%n%b", "--all"], { encoding: "utf8", maxBuffer: 64e6 });
  look("a commit message", log);
  const names = execFileSync("git", ["-C", dir, "log", "--format=", "--name-only", "--all"], { encoding: "utf8", maxBuffer: 64e6 });
  for (const f of new Set(names.split("\n").filter(Boolean))) if (MATERIAL.test(f) || /^(courses|books)\//.test(f)) say("in the history", "a file that was once committed", f);
}

if (made.length) console.log(`${made.length} made-up values (tests and examples), left alone: ${[...new Set(made.map((l) => l.split("  ")[0]))].slice(0, 8).join(", ")}`);
if (!found.length) { console.log(`ok, nothing of this person found in ${dir}`); process.exit(0); }
console.log(found.join("\n"));
console.log(`${found.length} to look at before this goes public`);
process.exit(1);
