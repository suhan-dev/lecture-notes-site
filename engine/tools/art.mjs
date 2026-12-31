// 링크 미리보기 그림(og.jpg)과 아이콘을 만든다. 그림이나 제목을 바꿨을 때만 돌린다.
//   node engine/tools/art.mjs      (playwright 와 파이썬 Pillow 가 필요하다)
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const site = path.join(root, "theme");
const fig = (n) => readFileSync(path.join(site, "figures", n + ".svg"), "utf8");
const page1 = readFileSync(path.join(root, "tools/art/og.html"), "utf8").replace("<!--FIGS-->", ["qft2", "qm1", "gr"].map(fig).join(""));
const type = { ".css": "text/css", ".woff2": "font/woff2" };
const server = createServer((q, r) => {
  const u = decodeURIComponent(q.url.split("?")[0]);
  if (u === "/og") return r.writeHead(200, { "content-type": "text/html" }).end(page1);
  try { const b = readFileSync(path.join(site, path.normalize(u))); r.writeHead(200, { "content-type": type[path.extname(u)] || "application/octet-stream" }).end(b); }
  catch { r.writeHead(404).end(); }
}).listen(0);
const port = server.address().port;
const browser = await chromium.launch();
const og = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2, colorScheme: "light" });
await og.goto(`http://localhost:${port}/og`, { waitUntil: "networkidle" });
await og.evaluate(() => document.fonts.ready);
await og.screenshot({ path: path.join(site, "og.jpg"), type: "jpeg", quality: 88 });
const icon = await browser.newPage({ viewport: { width: 512, height: 512 } });
await icon.setContent(`<style>body{margin:0}svg{display:block;width:512px}</style>${readFileSync(path.join(root, "tools/art/icon.svg"), "utf8")}`);
await icon.screenshot({ path: path.join(site, "icon-512.png") });
await browser.close();
server.close();
execFileSync("python3", ["-c", `
from PIL import Image
im = Image.open("icon-512.png").convert("RGB")
for name, s in (("icon-192.png", 192), ("apple-touch-icon.png", 180), ("favicon-32.png", 32)):
    im.resize((s, s), Image.LANCZOS).save(name)
im.resize((48, 48), Image.LANCZOS).save("favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
`], { cwd: site });
