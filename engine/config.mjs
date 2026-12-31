// Reads site.json and every course folder. No content rules here (check.mjs has them).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = process.env.NOTES_ROOT ? path.resolve(process.env.NOTES_ROOT) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const ENGINE = path.dirname(fileURLToPath(import.meta.url));
export const FIGURES = path.join(ENGINE, "theme/figures");
export const LANGS = ["ko", "en"];
export const SETS = ["notes", "problems"]; // two kinds of numbered documents, same file format

export const readJson = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const has = (f) => fs.existsSync(f);

/** Order of terms in a year: spring, summer, fall, winter */
export const termRank = (id) => id.slice(0, 5) + "1S2W".indexOf(id[5]);
const PART = { 1: ["1학기", "Spring"], 2: ["2학기", "Fall"], S: ["여름학기", "Summer"], W: ["겨울학기", "Winter"] };
export function termLabel(id, lang = "ko") {
  const [year, part] = id.split("-");
  const p = PART[part] || [part, part];
  return lang === "ko" ? `${year}년 ${p[0]}` : `${p[1]} ${year}`;
}

const pdfFiles = (pdfs, dir) => pdfs.map((p) => ({ ...p, files: Object.fromEntries(LANGS.filter((l) => p[l] && has(path.join(dir, "pdf", p[l]))).map((l) => [l, p[l]])) }));

export function loadCourse(term, id) {
  const dir = path.join(ROOT, "courses", term, id);
  const file = path.join(dir, "course.json");
  if (!has(file)) throw new Error(`courses/${term}/${id}/course.json is missing. Run: npm run new -- course ${term} ${id} "Name"`);
  const c = { languages: ["ko"], pdfs: [], ...readJson(file), term, id, dir, url: `/${term}/${id}/` };
  if (c.private) c.url = `/me${c.url}`; // the server shows /me/ to the owner alone
  c.ready = has(path.join(dir, "site/index.html")); // a finished site, copied as it is
  for (const set of SETS) {
    const d = path.join(dir, set);
    const nums = new Set();
    if (has(d)) for (const f of fs.readdirSync(d)) { const m = f.match(/^(\d\d)\.(ko|en)\.md$/); if (m) nums.add(+m[1]); }
    c[set] = [...nums].sort((a, b) => a - b).map((n) => {
      const files = {};
      for (const l of LANGS) { const f = path.join(d, `${String(n).padStart(2, "0")}.${l}.md`); if (has(f)) files[l] = f; }
      return { set, n, files };
    });
  }
  // homework from eTL (engine/hw.mjs): 01.json holds what eTL says, 01.ko.md the answer in the form of problems/
  const hw = path.join(dir, "homework");
  c.homework = !has(hw) ? [] : fs.readdirSync(hw).filter((f) => /^\d\d\.json$/.test(f)).sort().map((f) => {
    const file = path.join(hw, f), files = Object.fromEntries(LANGS.map((l) => [l, file.replace(/json$/, `${l}.md`)]).filter(([, x]) => has(x)));
    return { set: "homework", n: +f.slice(0, 2), file, files, ...readJson(file) };
  });
  c.pdfs = pdfFiles(c.pdfs, dir);
  const own = path.join(dir, "figure.svg");
  c.figureFile = has(own) ? own : path.join(FIGURES, `${c.figure || "default"}.svg`);
  return c;
}

/** Times of homework are Korean time without a zone: 2027-03-05T23:59 */
export const instant = (t) => (t ? Date.parse(`${t}+09:00`) : NaN);
/** Still to be handed in, so an answer is worth the work */
export const isOpen = (h, now = Date.now()) => !!h.answer && !h.exam && !h.gone && !h.submitted && !(instant(h.opens) > now) && !((h.due ? instant(h.due) : instant(`${h.given}T00:00`) + 21 * 864e5) < now);
/** none: no answer planned; wait: not answered yet; ready; check: answered, with places to check; changed: the sheet changed after the answer */
export function homeworkState(h, now) {
  const f = Object.values(h.files)[0];
  if (!f) return isOpen(h, now) ? "wait" : "none";
  const s = fs.readFileSync(f, "utf8");
  if (/^for:\s*"?([^"\s]*)/m.exec(s)?.[1] !== h.hash) return "changed";
  return DOUBT.test(s) ? "check" : "ready";
}
export const DOUBT = /^\*\*(확인할 곳|To check)\.\*\*/m;

export function loadSite() {
  const site = readJson(path.join(ROOT, "site.json"));
  site.origin = String(site.origin || "").replace(/\/+$/, "");
  site.terms = site.terms.map((t, i) => ({ id: t.id, now: i === 0, courses: t.courses.map((id) => loadCourse(t.id, id)) }));
  // books: for the owner alone; a finished viewer in site/, or PDFs in pdf/ like those of a course
  site.books = (site.books || []).map((id) => {
    const dir = path.join(ROOT, "books", id), own = path.join(dir, "figure.svg");
    const b = { languages: ["ko"], pdfs: [], ...readJson(path.join(dir, "book.json")) };
    return { ...b, pdfs: pdfFiles(b.pdfs, dir), term: "books", id, dir, url: `/me/books/${id}/`, private: true, ready: has(path.join(dir, "site")), figureFile: has(own) ? own : path.join(FIGURES, `${b.figure || "default"}.svg`) };
  });
  return site;
}
