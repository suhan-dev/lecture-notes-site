// The owner's own PDFs for the book viewer (engine/reader/store.js), kept for the owner's account so that every device the owner
// signs in on opens them without asking for the file again. The owner alone: no guest can read, write or find out about it.
// In pieces, because a row of D1 holds 2 MB and a free Worker has 10 ms: a piece is base64 text and goes through untouched.
//   GET                          → { files: [{ id, name, size, pages, at }], used, most }, in bytes
//   GET ?id=<book>               → { file: { up, name, size, n, ch, pages, at } | null }
//   GET ?id=<book>&up=<copy>&i=3 → the piece, as text
//   PUT ?id=<book>&up=<copy>&i=3 ← the piece. Nobody sees a copy before it is complete:
//   POST ?id=<book>              ← { up, name, size, n, ch, pages }: all pieces are there, this copy takes the place of the old one
//   DELETE ?id=<book>            → gone, for all devices
// The free database takes 500 MB, and base64 makes a PDF a third longer: past ALL pieces a PUT answers 507 and the file stays on its device.
import site from "../../site.json";
import { db } from "../../engine/server/auth.js";

const PIECE = 512 * 1024, TEXT = Math.ceil(PIECE / 3) * 4, MOST = 400, ALL = 600; // 200 MB a book, 300 MB for all of them
const no = (error, status) => Response.json({ error }, { status });
const whole = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;

export async function onRequest({ request, env, data: { user } }) {
  if (!user.owner) return no("owner", 403);
  if (!site.features?.sync) return no("off", 404); // npm run features -- sync=on
  const url = new URL(request.url), q = url.searchParams, id = q.get("id") || "", up = q.get("up") || "", i = q.has("i") ? Number(q.get("i")) : null, me = user.email;
  const d = await db(env), method = request.method;
  if (method === "GET" && !url.search) {
    const { results } = await d.prepare("SELECT id, name, size, pages, at FROM books WHERE email = ? ORDER BY at").bind(me).all();
    return Response.json({ files: results, used: results.reduce((n, f) => n + f.size, 0), most: ALL * PIECE });
  }
  if (!/^[a-z0-9-]{1,40}$/.test(id) || (i !== null && (!whole(i, 0, MOST - 1) || !/^[a-f0-9]{32}$/.test(up)))) return no("address", 400);

  if (method === "GET" && i === null) return Response.json({ file: await d.prepare("SELECT up, name, size, n, ch, pages, at FROM books WHERE email = ? AND id = ?").bind(me, id).first() });
  if (method === "GET") {
    const row = await d.prepare("SELECT v FROM pieces WHERE up = ? AND i = ? AND email = ? AND id = ?").bind(up, i, me, id).first();
    return row ? new Response(row.v, { headers: { "Content-Type": "text/plain; charset=utf-8" } }) : no("piece", 404);
  }
  if (method === "PUT") {
    if (i === null) return no("address", 400);
    if (Number(request.headers.get("Content-Length")) > TEXT) return no("long", 413);
    const v = await request.text();
    if (!v || v.length > TEXT || v.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(v)) return no("piece", 400);
    // the first piece clears what an earlier copy left behind when it broke off
    if (i === 0) await d.prepare("DELETE FROM pieces WHERE email = ?1 AND id = ?2 AND up <> ?3 AND up NOT IN (SELECT up FROM books WHERE email = ?1 AND id = ?2)").bind(me, id, up).run();
    if ((await d.prepare("SELECT COUNT(*) AS n FROM pieces WHERE NOT (up = ? AND i = ?)").bind(up, i).first()).n >= ALL) {
      await d.prepare("DELETE FROM pieces WHERE up = ?3 AND email = ?1 AND id = ?2 AND up NOT IN (SELECT up FROM books WHERE email = ?1 AND id = ?2)").bind(me, id, up).run(); // what came of this copy so far
      return no("full", 507);
    }
    await d.prepare("INSERT INTO pieces (up, i, email, id, v) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT (up, i) DO UPDATE SET v = ?5 WHERE email = ?3 AND id = ?4").bind(up, i, me, id, v).run();
    return Response.json({ ok: true });
  }
  if (method === "POST") {
    const f = await request.json().catch(() => null);
    if (!f || !/^[a-f0-9]{32}$/.test(f.up || "") || typeof f.name !== "string" || !whole(f.n, 1, MOST) || f.ch !== PIECE || !whole(f.size, (f.n - 1) * PIECE + 1, f.n * PIECE) || !whole(f.pages, 1, 99999)) return no("file", 400);
    const there = await d.prepare("SELECT COUNT(*) AS n FROM pieces WHERE up = ? AND email = ? AND id = ? AND i < ?").bind(f.up, me, id, f.n).first();
    if (there.n !== f.n) return no("incomplete", 409);
    const at = Date.now();
    await d.batch([
      d.prepare("INSERT INTO books (email, id, up, name, size, n, ch, pages, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9) ON CONFLICT (email, id) DO UPDATE SET up = ?3, name = ?4, size = ?5, n = ?6, ch = ?7, pages = ?8, at = ?9").bind(me, id, f.up, f.name.slice(0, 200), f.size, f.n, f.ch, f.pages, at),
      d.prepare("DELETE FROM pieces WHERE email = ? AND id = ? AND up <> ?").bind(me, id, f.up),
    ]);
    return Response.json({ ok: true, at });
  }
  if (method === "DELETE") {
    await d.batch(["books", "pieces"].map((t) => d.prepare(`DELETE FROM ${t} WHERE email = ? AND id = ?`).bind(me, id)));
    return Response.json({ ok: true });
  }
  return new Response(null, { status: 405 });
}
