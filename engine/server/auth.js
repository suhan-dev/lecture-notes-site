// Google sign-in, sessions and the guest list. Runs on Cloudflare (functions/_middleware.js).
//
// The button opens Google's own sign-in (OpenID Connect). Google posts an ID token back to AUTH_PATH, and it is checked here:
// signature (Google's published keys), issuer, audience (our client id), time, the nonce of our own cookie, email_verified,
// and the school's domain. Then the address must be the owner's (variable OWNER_EMAIL) or stand in the table `members`,
// which the owner edits at /settings/. A session is a random token in an HttpOnly cookie; D1 keeps only its SHA-256.
// Needs GOOGLE_CLIENT_ID, OWNER_EMAIL and the D1 binding DB. If one is missing nobody gets in.
import site from "../../site.json";

export const DOMAIN = site.domain || "snu.ac.kr";
export const SID = "sid", NONCE = "nonce", AUTH_PATH = "/__auth/google";
const DAYS = 180, SKEW = 60_000, CACHE_MS = 30_000;
const ISSUERS = ["https://accounts.google.com", "accounts.google.com"];
const CERTS = "https://www.googleapis.com/oauth2/v3/certs";
const enc = new TextEncoder();

export const missing = (env) => ["GOOGLE_CLIENT_ID", "OWNER_EMAIL", "DB"].filter((k) => !env[k]);
export const owners = (env) => String(env.OWNER_EMAIL || "").toLowerCase().split(/[\s,;]+/).filter(Boolean);
export const isEmail = (s) => typeof s === "string" && s.length <= 100 && /^[a-z0-9._+-]+@[a-z0-9.-]+$/.test(s) && s.endsWith("@" + DOMAIN);

/** One spelling for every address, or null: an encoded or doubled slash must not lead around the rules */
export function cleanPath(pathname) {
  let path;
  try { path = decodeURIComponent(pathname); } catch { return null; }
  return /%2f|%5c|%25|%00/i.test(pathname) || /\/\/|\\|\/\.\.?(\/|$)/.test(path) ? null : path;
}
/** /me/… is the owner's alone */
export const isMine = (path) => /^\/me(\/|\.|$)/i.test(path);

/* ---------- small helpers ---------- */
const hex = (b) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");
export const sha256 = async (s) => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
export const randomToken = (n = 32) => hex(crypto.getRandomValues(new Uint8Array(n)));
const unb64u = (s) => Uint8Array.from(atob(String(s).replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
const json64 = (s) => JSON.parse(new TextDecoder().decode(unb64u(s)));
export function readCookie(request, name) {
  for (const part of (request.headers.get("Cookie") || "").split(/;\s*/)) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i) === name) try { return decodeURIComponent(part.slice(i + 1)); } catch { return ""; }
  }
  return "";
}
const https = (request) => new URL(request.url).protocol === "https:";
export const sessionCookie = (request, token, age = DAYS * 86400) => `${SID}=${token}; Path=/; Max-Age=${age}; HttpOnly; SameSite=Lax${https(request) ? "; Secure" : ""}`;
// SameSite=None: Google posts the token from its own page
export const nonceCookie = (request, value, age = 600) => `${NONCE}=${encodeURIComponent(value)}; Path=/; Max-Age=${age}; HttpOnly${https(request) ? "; SameSite=None; Secure" : "; SameSite=Lax"}`;

export function googleUrl(env, origin, nonce) {
  return "https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID, redirect_uri: origin + AUTH_PATH, response_type: "id_token", response_mode: "form_post",
    scope: "openid email", nonce, state: nonce, hd: DOMAIN, prompt: "select_account",
  });
}

/* ---------- the ID token ---------- */
const KEYS = { map: new Map(), until: 0, at: 0 };
async function googleKey(kid, now) {
  if (KEYS.map.has(kid) && now < KEYS.until) return KEYS.map.get(kid);
  if (now - KEYS.at < 60_000 && KEYS.map.size && !KEYS.map.has(kid)) return null; // an unknown key asks Google at most once a minute
  const r = await fetch(CERTS);
  if (!r.ok) throw new Error("certs " + r.status);
  const age = +((r.headers.get("Cache-Control") || "").match(/max-age=(\d+)/)?.[1] || 3600), map = new Map();
  for (const k of (await r.json()).keys || []) {
    if (k.kty === "RSA" && (!k.alg || k.alg === "RS256") && k.kid) map.set(k.kid, await crypto.subtle.importKey("jwk", { kty: "RSA", n: k.n, e: k.e, alg: "RS256", ext: true }, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]));
  }
  Object.assign(KEYS, { map, at: now, until: now + Math.min(Math.max(age, 60), 86400) * 1000 });
  return map.get(kid) || null;
}

/** → { email, sub }, or null for a token that does not check out, or { denied: true } for a good token of another school */
export async function verifyIdToken(env, token, nonce, now = Date.now()) {
  if (typeof token !== "string" || token.length > 8192 || !nonce) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const head = json64(parts[0]), c = json64(parts[1]);
    if (head.alg !== "RS256" || typeof head.kid !== "string") return null;
    const key = await googleKey(head.kid, now);
    if (!key || !(await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, unb64u(parts[2]), enc.encode(parts[0] + "." + parts[1])))) return null;
    if (!ISSUERS.includes(c.iss) || c.aud !== env.GOOGLE_CLIENT_ID || c.nonce !== nonce) return null;
    if (!(c.exp * 1000 + SKEW > now) || (c.iat && c.iat * 1000 - SKEW > now) || typeof c.sub !== "string" || !c.sub) return null;
    const email = String(c.email || "").toLowerCase();
    if (c.email_verified !== true || c.hd !== DOMAIN || !isEmail(email)) return { denied: true };
    return { email, sub: c.sub };
  } catch (e) {
    if (String(e.message).startsWith("certs")) throw e;
    return null;
  }
}

/* ---------- D1 ---------- */
const TABLES = [
  // a live database keeps its tables as they were first made: a new fact goes into a new table, not into a new column
  "CREATE TABLE IF NOT EXISTS members (email TEXT PRIMARY KEY, added_at INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS accounts (email TEXT PRIMARY KEY, sub TEXT NOT NULL, last_at INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, email TEXT NOT NULL, expires_at INTEGER NOT NULL)",
  // shares: how many questions a day this guest may ask with the owner's key; used: how many were asked (engine/server/ai.js)
  "CREATE TABLE IF NOT EXISTS shares (email TEXT PRIMARY KEY, daily INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS keys (email TEXT NOT NULL, provider TEXT NOT NULL, sealed TEXT NOT NULL, hint TEXT NOT NULL, PRIMARY KEY (email, provider))",
  "CREATE TABLE IF NOT EXISTS prefs (email TEXT PRIMARY KEY, model TEXT NOT NULL)",
  // spots: where this account stopped reading, the language and the opened solutions (functions/api/places.js)
  "CREATE TABLE IF NOT EXISTS spots (email TEXT NOT NULL, k TEXT NOT NULL, v TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (email, k))",
  "CREATE INDEX IF NOT EXISTS spots_at ON spots (email, at)", // an open page asks every few seconds what is new
  "CREATE TABLE IF NOT EXISTS used (email TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (email, day))",
  "CREATE TABLE IF NOT EXISTS chats (id TEXT PRIMARY KEY, email TEXT NOT NULL, title TEXT NOT NULL, page TEXT NOT NULL, place TEXT NOT NULL, at INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS chats_mine ON chats (email, at)",
  "CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY, chat TEXT NOT NULL, email TEXT NOT NULL, role TEXT NOT NULL, text TEXT NOT NULL, context TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS messages_chat ON messages (chat, id)",
  // books: the owner's own PDF for a book viewer, in pieces (functions/api/book.js)
  "CREATE TABLE IF NOT EXISTS books (email TEXT NOT NULL, id TEXT NOT NULL, up TEXT NOT NULL, name TEXT NOT NULL, size INTEGER NOT NULL, n INTEGER NOT NULL, ch INTEGER NOT NULL, pages INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (email, id))",
  "CREATE TABLE IF NOT EXISTS pieces (up TEXT NOT NULL, i INTEGER NOT NULL, email TEXT NOT NULL, id TEXT NOT NULL, v TEXT NOT NULL, PRIMARY KEY (up, i))",
];
const PERSONAL = ["members", "shares", "sessions", "accounts", "keys", "prefs", "used", "chats", "messages", "spots", "books", "pieces"];
let ready = null;
export async function db(env) {
  ready ??= env.DB.batch(TABLES.map((s) => env.DB.prepare(s)));
  try { await ready; } catch (e) { ready = null; throw e; }
  return env.DB;
}
async function role(env, email) {
  if (owners(env).includes(email)) return "owner";
  return (await (await db(env)).prepare("SELECT 1 FROM members WHERE email = ?").bind(email).first()) ? "guest" : null;
}

/** A checked Google account → a session token, or null if it is not invited (or another Google account took the address) */
export async function startSession(env, { email, sub }, now = Date.now()) {
  if (!(await role(env, email))) return null;
  const d = await db(env), row = await d.prepare("SELECT sub FROM accounts WHERE email = ?").bind(email).first();
  if (row && row.sub !== sub) return null;
  const token = randomToken();
  await d.batch([
    d.prepare("INSERT INTO accounts (email, sub, last_at) VALUES (?1, ?2, ?3) ON CONFLICT (email) DO UPDATE SET last_at = ?3").bind(email, sub, now),
    d.prepare("INSERT INTO sessions (hash, email, expires_at) VALUES (?, ?, ?)").bind(await sha256(token), email, now + DAYS * 86400e3),
    d.prepare("DELETE FROM sessions WHERE expires_at <= ?").bind(now),
  ]);
  return token;
}

// answers of the last half minute, so that a page and its files ask D1 once
const CACHE = new Map();
/** → { email, owner } or null */
export async function currentUser(env, request, now = Date.now()) {
  const token = readCookie(request, SID);
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const hash = await sha256(token), hit = CACHE.get(hash);
  if (hit && hit.until > now) return hit.user;
  const row = await (await db(env)).prepare("SELECT email FROM sessions WHERE hash = ? AND expires_at > ?").bind(hash, now).first();
  const r = row && (await role(env, row.email)), user = r ? { email: row.email, owner: r === "owner" } : null;
  if (CACHE.size > 500) CACHE.clear();
  if (user) CACHE.set(hash, { user, until: now + CACHE_MS }); else CACHE.delete(hash);
  return user;
}
export async function endSession(env, request) {
  const hash = await sha256(readCookie(request, SID));
  CACHE.delete(hash);
  await (await db(env)).prepare("DELETE FROM sessions WHERE hash = ?").bind(hash).run();
}

/* ---------- the guest list ---------- */
export async function listMembers(env) {
  const { results } = await (await db(env)).prepare("SELECT m.email, m.added_at, COALESCE(s.daily, 0) AS daily, a.last_at FROM members m LEFT JOIN accounts a ON a.email = m.email LEFT JOIN shares s ON s.email = m.email ORDER BY m.added_at DESC").all();
  return results;
}
export async function addMembers(env, emails, now = Date.now()) {
  const d = await db(env);
  await d.batch(emails.map((e) => d.prepare("INSERT OR IGNORE INTO members (email, added_at) VALUES (?, ?)").bind(e, now)));
}
export async function setDaily(env, email, n) {
  await (await db(env)).prepare("INSERT INTO shares (email, daily) SELECT email, ?2 FROM members WHERE email = ?1 ON CONFLICT (email) DO UPDATE SET daily = ?2").bind(email, n).run();
}
/** Off the list, signed out everywhere, and nothing of the person kept */
export async function removeMember(env, email) {
  const d = await db(env);
  await d.batch(PERSONAL.map((t) => d.prepare(`DELETE FROM ${t} WHERE email = ?`).bind(email)));
  CACHE.clear();
}
