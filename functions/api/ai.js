// The account's model and keys. GET → state; PUT { model } or { provider, key }; DELETE { provider }
import { PROVIDERS, canStore, chooseModel, dropKey, saveKey, state } from "../../engine/server/ai.js";

export async function onRequest({ request, env, data: { user } }) {
  const b = request.method === "GET" ? {} : await request.json().catch(() => ({}));
  let ok = true;
  if (request.method === "PUT" && b.model) ok = await chooseModel(env, user.email, b.model);
  else if (request.method === "PUT") {
    if (!canStore(env)) return Response.json({ error: "lock" }, { status: 409 });
    ok = PROVIDERS.includes(b.provider) && (await saveKey(env, user.email, b.provider, String(b.key || "").trim()));
  } else if (request.method === "DELETE") await dropKey(env, user.email, String(b.provider || ""));
  else if (request.method !== "GET") return new Response(null, { status: 405 });
  return ok ? Response.json(await state(env, user)) : Response.json({ error: "form" }, { status: 400 });
}
