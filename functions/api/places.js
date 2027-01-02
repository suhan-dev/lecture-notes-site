// Where the account stopped reading, in every document: GET → all of them; POST { spots: { key: text | null } } → keep or drop.
// GET ?since=<at> → only what changed after that, for a page that stays open.
// The viewer (engine/theme/keep.js) mirrors its own small store here, so another computer carries on at the same line.
import { db } from "../../engine/server/auth.js";

const KEYS = 500, AT_ONCE = 60, room = (k) => (k.startsWith("rdm-") ? 200000 : 20000); // the notes of a whole book are long
const FIRST = "ORDER BY (k LIKE 'rd-shelf-%' OR k LIKE 'rdm-%') DESC, at DESC LIMIT"; // the list of books and the notes in them never make room for a place
export async function onRequest({ request, env, data: { user } }) {
  const d = await db(env), me = user.email;
  if (request.method === "POST") {
    const spots = (await request.json().catch(() => ({})))?.spots;
    if (!spots || typeof spots !== "object" || Array.isArray(spots)) return Response.json({ error: "spots" }, { status: 400 });
    const rows = Object.entries(spots).slice(0, AT_ONCE).filter(([k, v]) => k.length <= 120 && (v === null || (typeof v === "string" && v.length <= room(k))));
    const now = Date.now();
    if (rows.length) await d.batch(rows.map(([k, v]) => v === null
      ? d.prepare("DELETE FROM spots WHERE email = ? AND k = ?").bind(me, k)
      : d.prepare("INSERT INTO spots (email, k, v, at) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (email, k) DO UPDATE SET v = ?3, at = ?4").bind(me, k, v, now)));
    await d.prepare(`DELETE FROM spots WHERE email = ?1 AND k NOT IN (SELECT k FROM spots WHERE email = ?1 ${FIRST} ?2)`).bind(me, KEYS).run();
    return Response.json({ ok: true, at: now });
  }
  if (request.method !== "GET") return new Response(null, { status: 405 });
  const since = Number(new URL(request.url).searchParams.get("since")) || 0;
  const { results } = await (since ? d.prepare("SELECT k, v, at FROM spots WHERE email = ? AND at > ? ORDER BY at LIMIT ?").bind(me, since, KEYS)
    : d.prepare(`SELECT k, v, at FROM spots WHERE email = ? ${FIRST} ?`).bind(me, KEYS)).all();
  return Response.json({ now: Date.now(), spots: Object.fromEntries(results.map((r) => [r.k, { v: r.v, at: r.at }])) });
}
