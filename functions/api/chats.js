// The account's own conversations. GET → list; GET ?id= → one; POST { id, answer, use } → keep the answer just read; DELETE { id } or { all: true }
import { db } from "../../engine/server/auth.js";

const pick = (c) => ({ selection: c.selection, use: c.use });
export async function onRequest({ request, env, data: { user } }) {
  const d = await db(env), me = user.email, id = new URL(request.url).searchParams.get("id");
  if (request.method === "GET" && id) {
    const chat = await d.prepare("SELECT id, title, page, place, at FROM chats WHERE id = ? AND email = ?").bind(id, me).first();
    if (!chat) return Response.json({ error: "none" }, { status: 404 });
    const { results } = await d.prepare("SELECT role, text, context FROM messages WHERE chat = ? AND email = ? ORDER BY id").bind(id, me).all();
    return Response.json({ ...chat, messages: results.map((m) => ({ role: m.role, text: m.text, ...pick(JSON.parse(m.context || "{}")) })) });
  }
  const b = request.method === "GET" ? {} : await request.json().catch(() => ({}));
  if (request.method === "POST") {
    const answer = String(b.answer || "").slice(0, 200000), use = String(b.use || "").slice(0, 200);
    const last = await d.prepare("SELECT role FROM messages WHERE chat = ? AND email = ? ORDER BY id DESC LIMIT 1").bind(String(b.id || ""), me).first();
    if (last?.role !== "user" || !answer) return Response.json({ error: "none" }, { status: 404 });
    await d.prepare("INSERT INTO messages (chat, email, role, text, context, at) VALUES (?, ?, 'assistant', ?, ?, ?)").bind(b.id, me, answer, JSON.stringify({ use }), Date.now()).run();
    return Response.json({ ok: true });
  }
  if (request.method === "DELETE") {
    await d.batch(b.all === true ? ["chats", "messages"].map((t) => d.prepare(`DELETE FROM ${t} WHERE email = ?`).bind(me))
      : [d.prepare("DELETE FROM chats WHERE id = ? AND email = ?").bind(String(b.id || ""), me), d.prepare("DELETE FROM messages WHERE chat = ? AND email = ?").bind(String(b.id || ""), me)]);
  } else if (request.method !== "GET") return new Response(null, { status: 405 });
  const { results } = await d.prepare("SELECT id, title, page, place, at FROM chats WHERE email = ? ORDER BY at DESC LIMIT 100").bind(me).all();
  return Response.json({ chats: results });
}
