// GET → who is signed in. tag: a short name for the account, which keeps the things of two accounts in one browser apart (engine/reader/shelf.js)
export async function onRequestGet({ data: { user } }) {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(user.email)));
  return Response.json({ email: user.email, owner: user.owner, tag: Array.from(h.slice(0, 4), (x) => x.toString(16).padStart(2, "0")).join("") });
}
