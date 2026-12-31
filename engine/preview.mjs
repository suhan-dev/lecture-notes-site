// npm run preview    Builds and serves dist/ at http://localhost:4173.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { ROOT, ENGINE } from "./config.mjs";

execFileSync(process.execPath, [path.join(ENGINE, "build.mjs")], { stdio: "inherit" });
const DIST = path.join(ROOT, "dist");
const TYPE = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".pdf": "application/pdf", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
http.createServer((q, r) => {
  let f = path.join(DIST, path.normalize(decodeURIComponent(q.url.split("?")[0])));
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, "index.html");
  const ok = f.startsWith(DIST) && fs.existsSync(f);
  r.writeHead(ok ? 200 : 404, { "content-type": TYPE[path.extname(ok ? f : ".html")] || "application/octet-stream" }).end(fs.readFileSync(ok ? f : path.join(DIST, "404.html")));
}).listen(process.env.PORT || 4173, () => console.log(`http://localhost:${process.env.PORT || 4173}`));
