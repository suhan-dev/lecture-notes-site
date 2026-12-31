// POST { chat?, source, page, place, section, selection?, question } → the model's event stream; the header X-Chat names the conversation
import { access, buildMessages, giveBack, pickSections, readText, stream, systemText } from "../../engine/server/ai.js";
import { db, randomToken } from "../../engine/server/auth.js";

const no = (error, status = 400) => Response.json({ error }, { status });
export async function onRequestPost({ request, env, data: { user } }) {
  const b = await request.json().catch(() => ({})), question = String(b.question || "").trim().slice(0, 8000);
  if (!question) return no("empty");
  const text = await readText(env, request.url, user, b.source);
  if (!text) return no("page", 404);
  const d = await db(env), now = Date.now();
  let chat = null, history = [];
  if (b.chat) {
    chat = await d.prepare("SELECT id, page FROM chats WHERE id = ? AND email = ?").bind(String(b.chat), user.email).first();
    if (!chat || chat.page !== String(b.page)) chat = null; // another lecture is another conversation
    else history = (await d.prepare("SELECT role, text, context FROM messages WHERE chat = ? AND email = ? ORDER BY id DESC LIMIT 16").bind(chat.id, user.email).all()).results.reverse();
    while (history.length && history[0].role !== "user") history.shift();
  }
  const right = await access(env, user);
  if (right.error) return no(right.error, 402);
  const context = JSON.stringify({ sections: pickSections(text, String(b.section || ""), question), selection: String(b.selection || "").slice(0, 3000) || undefined });
  const out = await stream(env, right, systemText(text), buildMessages(text, [...history, { role: "user", text: question, context }]));
  if (out.error) {
    if (right.counted) await giveBack(env, user.email);
    return no(out.error, 502);
  }
  const id = chat?.id || randomToken(12);
  await d.batch([
    chat ? d.prepare("UPDATE chats SET at = ? WHERE id = ? AND email = ?").bind(now, id, user.email)
      : d.prepare("INSERT INTO chats (id, email, title, page, place, at) VALUES (?, ?, ?, ?, ?, ?)").bind(id, user.email, question.slice(0, 80), String(b.page || "").slice(0, 200), `${text.course}, ${text.title}`.slice(0, 200), now),
    d.prepare("INSERT INTO messages (chat, email, role, text, context, at) VALUES (?, ?, 'user', ?, ?, ?)").bind(id, user.email, question, context, now),
  ]);
  return new Response(out.body, { headers: { "Content-Type": "text/event-stream; charset=utf-8", "X-Chat": id, "X-Model": right.model.name } });
}
