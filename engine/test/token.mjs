// node engine/test/token.mjs    Google ID tokens: a good one, and everything that must be refused.
import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
// auth.js imports site.json the way Cloudflare's builder reads it, which Node does not
registerHooks({ load: (url, ctx, next) => (url.endsWith(".json") ? { format: "module", shortCircuit: true, source: "export default " + fs.readFileSync(new URL(url), "utf8") } : next(url, ctx)) });
const { DOMAIN, verifyIdToken } = await import("../server/auth.js");

const alg = { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" };
const [ours, other] = await Promise.all([0, 1].map(() => crypto.subtle.generateKey(alg, true, ["sign", "verify"])));
const jwk = { ...(await crypto.subtle.exportKey("jwk", ours.publicKey)), kid: "k1", alg: "RS256" };
globalThis.fetch = async () => Response.json({ keys: [jwk] });
const b = (x) => Buffer.from(typeof x === "string" ? x : JSON.stringify(x)).toString("base64url");
const now = Date.now(), env = { GOOGLE_CLIENT_ID: "cid" };
const base = { iss: "https://accounts.google.com", aud: "cid", sub: "1", email: `Kim@${DOMAIN}`, email_verified: true, hd: DOMAIN, nonce: "n", iat: now / 1000 - 5, exp: now / 1000 + 3000 };
async function token(change = {}, head = {}, key = ours) {
  const t = `${b({ alg: "RS256", kid: "k1", ...head })}.${b({ ...base, ...change })}`;
  return `${t}.${Buffer.from(await crypto.subtle.sign(alg.name, key.privateKey, Buffer.from(t))).toString("base64url")}`;
}
const check = async (t, nonce = "n") => verifyIdToken(env, t, nonce, now);
assert.deepEqual(await check(await token()), { email: `kim@${DOMAIN}`, sub: "1" });
const refused = {
  "another key": await token({}, {}, other), "alg none": await token({}, { alg: "none" }), "unknown key id": await token({}, { kid: "k2" }),
  "another client": await token({ aud: "x" }), "another issuer": await token({ iss: "https://evil.example" }), expired: await token({ exp: now / 1000 - 100 }),
  "from the future": await token({ iat: now / 1000 + 900 }), "no sub": await token({ sub: "" }), garbage: "a.b.c", empty: "",
};
for (const [k, t] of Object.entries(refused)) assert.equal(await check(t), null, k);
assert.equal(await check(await token(), "other nonce"), null);
assert.equal(await check(await token(), ""), null);
const [h, , s] = (await token()).split(".");
assert.equal(await check(`${h}.${b({ ...base, email: `boss@${DOMAIN}` })}.${s}`), null, "changed claims");
for (const c of [{ hd: "gmail.com" }, { hd: undefined }, { email: "kim@gmail.com" }, { email: `kim@${DOMAIN}.evil.com` }, { email_verified: false }]) assert.deepEqual(await check(await token(c)), { denied: true }, JSON.stringify(c));
console.log("ok, tokens");
