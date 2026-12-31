// eTL (Canvas), reading only. etl.mjs fetches material with it, hw.mjs homework. Token: ETL_TOKEN in .env (guide/etl.md).
import "./net.mjs";
import fs from "node:fs";
import path from "node:path";
import { ROOT, loadSite } from "./config.mjs";

const env = path.join(ROOT, ".env");
if (fs.existsSync(env)) for (const l of fs.readFileSync(env, "utf8").split("\n")) { const m = /^\s*([A-Z_]+)\s*=\s*"?([^"\s]*)"?/.exec(l); if (m) process.env[m[1]] ??= m[2]; }
export const HOST = String(loadSite().lms || "https://myetl.snu.ac.kr").replace(/\/+$/, "");
const token = process.env.ETL_TOKEN;
export const stop = (m) => { console.log(m); process.exit(1); };

/** GET /api/v1/<p>, all pages of it. soft: null instead of stopping when the teacher has closed that part */
export async function api(p, soft) {
  let url = `${HOST}/api/v1/${p}${p.includes("?") ? "&" : "?"}per_page=100`, out = [];
  while (url) {
    const r = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    if (!r.ok) {
      if (soft && r.status < 500) return null;
      stop(r.status === 401 ? `eTL refused the token → ${token ? "make a new one" : "put ETL_TOKEN in .env"} (guide/etl.md)` : `eTL answered ${r.status} for ${p}`);
    }
    const d = await r.json();
    if (!Array.isArray(d)) return d;
    out = out.concat(d);
    url = /<([^>]+)>;\s*rel="next"/.exec(r.headers.get("link") || "")?.[1];
    if (url && !url.startsWith(HOST + "/")) stop(`eTL points to another server: ${new URL(url).host}`); // the token goes to eTL alone
  }
  return out;
}

const SIGN = { nbsp: " ", lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" };
export const plainText = (s) => s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, k) => (k[0] === "#" ? String.fromCodePoint(/^#x/i.test(k) ? parseInt(k.slice(2), 16) : +k.slice(1)) : SIGN[k.toLowerCase()] ?? m));
export const words = (h) => plainText((h || "").replace(/<(br|\/p|\/li|\/div)[^>]*>/gi, "\n").replace(/<[^>]+>/g, "")).replace(/[ \t\u00a0]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
export const kst = (iso) => (iso ? new Date(Date.parse(iso) + 9 * 3600e3).toISOString().slice(0, 16).replace("T", " ") : "");
export const clean = (s) => s.normalize("NFC").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").replace(/^\.+/, "_");

/** "2027-1" of a course on eTL: from the name of its term ("2027년 1학기") or of the course itself ("2027-1 …") */
export function termOf(c) {
  const m = /^(\d{4})\D{0,3}(1학기|2학기|하계|여름|동계|겨울)/.exec(c.term?.name || "");
  if (m) return `${m[1]}-${{ "1학기": 1, "2학기": 2, 하계: "S", 여름: "S", 동계: "W", 겨울: "W" }[m[2]]}`;
  const n = /^(\d{4})-([1-4])\s/.exec(c.name || "");
  return n ? `${n[1]}-${{ 1: 1, 2: 2, 3: "S", 4: "W" }[n[2]]}` : "";
}
export const myCourses = async () => (await api("courses?include[]=term&state[]=available")).filter((c) => c.name);

/** Files under Files, and those that only stand in a module. open: the Files tab is not closed */
export async function courseFiles(id) {
  const files = new Map(), [list, modules] = await Promise.all([api(`courses/${id}/files`, true), api(`courses/${id}/modules?include[]=items`, true)]);
  for (const f of list || []) files.set(f.id, f);
  const more = (modules || []).flatMap((m) => m.items || []).filter((i) => i.type === "File" && !files.has(i.content_id));
  for (const f of await Promise.all(more.map((i) => api(`courses/${id}/files/${i.content_id}`, true)))) if (f?.url) files.set(f.id, f);
  return { files: [...files.values()], open: !!list };
}
export const notices = async (id) => (await api(`announcements?context_codes[]=course_${id}&start_date=2000-01-01&end_date=2100-01-01`, true)) || [];
/** Saves a file; returns "" or what went wrong */
export async function save(f, to, limit) {
  if (f.size > limit) return "too large";
  const r = await fetch(f.url);
  if (!r.ok) return `error ${r.status}`;
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(to, Buffer.from(await r.arrayBuffer()));
  return "";
}
