// The guest list, for the owner. GET → list; POST { emails: "a@…, b@…" } → invite; PATCH { email, daily } → share the key; DELETE { email } → out
import { DOMAIN, addMembers, isEmail, listMembers, owners, removeMember, setDaily } from "../../engine/server/auth.js";

export async function onRequest({ request, env, data }) {
  if (!data.user?.owner) return Response.json({ error: "owner only" }, { status: 403 });
  if (request.method === "POST") {
    const words = String((await request.json().catch(() => ({}))).emails || "").toLowerCase().split(/[\s,;]+/).filter(Boolean).slice(0, 200);
    const emails = [...new Set(words.map((w) => (w.includes("@") ? w : `${w}@${DOMAIN}`)))], bad = emails.filter((e) => !isEmail(e));
    if (!emails.length || bad.length) return Response.json({ error: "emails", bad, domain: DOMAIN }, { status: 400 });
    await addMembers(env, emails.filter((e) => !owners(env).includes(e)));
  } else if (request.method === "PATCH") { // { email, daily }: questions a day with the owner's key
    const b = await request.json().catch(() => ({}));
    await setDaily(env, String(b.email || ""), Math.min(Math.max(Math.trunc(+b.daily) || 0, 0), 1000));
  } else if (request.method === "DELETE") {
    await removeMember(env, String((await request.json().catch(() => ({}))).email || "").toLowerCase());
  } else if (request.method !== "GET") return new Response(null, { status: 405 });
  return Response.json({ domain: DOMAIN, members: await listMembers(env) });
}
