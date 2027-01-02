// The door. Every page, file and API call comes through here first (files without content are let past in dist/_routes.json).
//   site.json "access": "invite" → only the owner and invited accounts;  "open" → everybody may read, /me/ and /api/ still need an account
//   /me/…  → the owner alone, on every kind of site
import site from "../site.json";
import { AUTH_PATH, NONCE, cleanPath, currentUser, endSession, googleUrl, isMine, missing, nonceCookie, randomToken, readCookie, sessionCookie, startSession, verifyIdToken } from "../engine/server/auth.js";

const PUBLIC = /^\/(robots\.txt|build\.json|site\.webmanifest|favicon\.(ico|svg)|og\.jpg|(favicon|icon|apple-touch-icon)[a-z0-9-]*\.png|(style|read|settings|ask|pages|keep|copy|hw|sent)\.(css|js)|covers\/[a-z]+\.webp|reader\/[a-z0-9-]+\.(js|css|webp)|fonts\/.*|katex\/.*|lib\/.*)$/;
const TEXT = {
  denied: "초대받은 계정이 아닙니다. 사이트 주인에게 초대를 부탁하고, 초대받은 학교 메일로 로그인하세요.",
  again: "로그인하지 못했습니다. 다시 시도하세요.",
  down: "잠시 뒤에 다시 시도하세요.",
};
const COURSE = /^\/\d{4}-[12SW]\/[a-z0-9-]+\/((ko|en)\/)?$/;
const json = (status, error) => new Response(JSON.stringify({ error }), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const back = (v) => (/^\/(?![/\\]|__)/.test(v || "") ? v : "/");

function sealed(res, cache = "private, no-cache") {
  const r = new Response(res.body, res);
  if (cache) r.headers.set("Cache-Control", cache);
  r.headers.set("X-Robots-Tag", "noindex, nofollow");
  r.headers.set("Referrer-Policy", "same-origin");
  r.headers.set("X-Content-Type-Options", "nosniff");
  r.headers.set("X-Frame-Options", "SAMEORIGIN");
  return r;
}
const page = (env, url, name) => env.ASSETS.fetch(new Request(new URL(name, url.origin)));
async function lost(env, url) { return sealed(new Response((await page(env, url, "/404")).body, { status: 404, headers: { "Content-Type": "text/html; charset=utf-8" } }), "no-store"); }

async function gate(ctx, url, { next = "/", msg = "", status = 200 } = {}) {
  const { env, request } = ctx, need = missing(env);
  const kept = readCookie(request, NONCE).split("|")[0], nonce = /^[a-f0-9]{32}$/.test(kept) ? kept : randomToken(16);
  const html = (await (await page(env, url, "/signin")).text())
    .replace("%HREF%", need.length ? "" : esc(googleUrl(env, url.origin, nonce)))
    .replace("%MSG%", esc(need.length ? `아직 설정이 끝나지 않았습니다. Cloudflare에 넣을 값: ${need.join(", ")}` : msg));
  const r = new Response(html, { status: need.length ? 503 : status, headers: { "Content-Type": "text/html; charset=utf-8" } });
  if (!need.length) r.headers.append("Set-Cookie", nonceCookie(request, `${nonce}|${next}`));
  return sealed(r, "no-store");
}

// Google posts back here: id_token and state, or error
async function signIn(ctx, url) {
  const { env, request } = ctx;
  if (request.method !== "POST" || missing(env).length) return Response.redirect(url.origin + "/", 303);
  const [nonce, to] = readCookie(request, NONCE).split("|"), next = back(to), f = await request.formData().catch(() => null);
  if (!f || f.get("error")) return gate(ctx, url, { next, msg: f?.get("error") === "access_denied" ? "" : TEXT.again });
  let token = null, who = null;
  try {
    who = nonce && f.get("state") === nonce ? await verifyIdToken(env, f.get("id_token"), nonce) : null;
    if (who?.email) token = await startSession(env, who);
  } catch (e) { console.warn("sign-in", e.message); return gate(ctx, url, { next, msg: TEXT.down, status: 503 }); }
  if (!token) return gate(ctx, url, { next, msg: who ? TEXT.denied : TEXT.again, status: 403 });
  const h = new Headers({ Location: next, "Cache-Control": "no-store" });
  h.append("Set-Cookie", sessionCookie(request, token));
  h.append("Set-Cookie", nonceCookie(request, "", 0));
  return new Response(null, { status: 303, headers: h });
}

export async function onRequest(ctx) {
  const { request, env, next } = ctx, url = new URL(request.url);
  const path = cleanPath(url.pathname);
  if (!path) return lost(env, url);
  if (PUBLIC.test(path)) return next();
  if (path === "/signin" || path === "/signin.html") return Response.redirect(url.origin + "/", 302);
  if (path === AUTH_PATH) return signIn(ctx, url);
  if (path === "/__logout") {
    if (!missing(env).length) await endSession(env, request).catch(() => {});
    return new Response(null, { status: 303, headers: { Location: "/", "Cache-Control": "no-store", "Set-Cookie": sessionCookie(request, "", 0) } });
  }

  const api = path.startsWith("/api/"), mine = isMine(path), account = api || mine || path.startsWith("/settings");
  let user = null;
  if (!missing(env).length) try { user = await currentUser(env, request); } catch (e) {
    console.warn("session", e.message);
    if (account || site.access !== "open") return api ? json(503, "down") : gate(ctx, url, { next: path + url.search, msg: TEXT.down, status: 503 });
  }
  if (!user && (account || site.access !== "open")) {
    if (api) return json(401, "sign in");
    // only a page gets the sign-in page; pictures and scripts get a plain answer
    const dest = request.headers.get("Sec-Fetch-Dest");
    if (dest ? !["document", "iframe"].includes(dest) : /\.(?!html$)[a-z0-9]{2,11}$/i.test(path)) return new Response("sign in", { status: 401, headers: { "Cache-Control": "no-store" } });
    return gate(ctx, url, { next: back(path + url.search) });
  }
  if (mine && !user.owner) return lost(env, url);
  ctx.data.user = user;
  if (api) {
    if (!["GET", "HEAD"].includes(request.method) && request.headers.get("Origin") !== url.origin) return json(403, "origin");
    return sealed(await next(), "no-store");
  }
  if (["/", "/past/", "/books/", "/books/read/"].includes(path) && user?.owner) return sealed(await page(env, url, "/me" + path));
  if (user?.owner && !url.search && COURSE.test(path)) { // the owner's page of a course has homework on it, if there is any
    const own = await page(env, url, "/me" + path);
    if (own.ok) return sealed(own);
  }
  return sealed(await next());
}
