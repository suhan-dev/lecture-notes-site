// npm run print -- <file.md> [--sheet]      a PDF to print, from Markdown in the form of guide/notes.md (guide/exam.md)
//   paper (default)  A4, one column. With ::: solution in it, two files: <name>.pdf (problems only) and <name>-solutions.pdf
//   --sheet          cheat sheet: every ## is a box, packed into A4 pages of three columns; says how full each column is
// Front matter: title, sub (small line beside it), foot, size (points; paper 10.5, sheet 7.3). Uses the Chrome or Edge of this computer.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { ENGINE, ROOT } from "./config.mjs";
import { esc, parse, render } from "./md.mjs";

const args = process.argv.slice(2), sheet = args.includes("--sheet"), file = args.find((a) => /\.md$/i.test(a));
const stop = (m) => { console.log(m); process.exit(1); };
if (!file || !fs.existsSync(file)) stop("npm run print -- <file.md> [--sheet]   (guide/exam.md)");

const WHERE = [process.env.CHROME, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge", "/Applications/Chromium.app/Contents/MacOS/Chromium",
  ...[process.env.PROGRAMFILES, process.env["PROGRAMFILES(X86)"], process.env.LOCALAPPDATA].filter(Boolean).flatMap((d) => [path.join(d, "Google/Chrome/Application/chrome.exe"), path.join(d, "Microsoft/Edge/Application/msedge.exe")]),
  ...["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge"].flatMap((n) => (process.env.PATH || "").split(path.delimiter).map((d) => path.join(d, n))), "/opt/pw-browsers/chromium"];
const chrome = WHERE.find((f) => f && fs.existsSync(f) && fs.statSync(f).isFile()) || stop("no Chrome or Edge found → install one, or CHROME=<path to it> npm run print -- …");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "print-"));
const browser = (...a) => execFileSync(chrome, ["--headless=new", "--disable-gpu", "--disable-background-networking", "--disable-component-update", "--no-first-run", "--allow-file-access-from-files", `--user-data-dir=${path.join(tmp, "profile")}`, ...(process.getuid?.() === 0 ? ["--no-sandbox"] : []), "--virtual-time-budget=20000", ...a], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 1e9 });

/* ---------- the text ---------- */
const lang = /\.en\.md$/i.test(file) ? "en" : "ko", doc = parse(file, { n: 1, lang }), L = lang === "ko" ? 0 : 1, { title = path.basename(file, ".md"), sub = "", foot = "" } = doc.meta;
// one document on its own: 1, 2, 3 and not 1.1, 1.2, 1.3
const own = (o) => { if (o?.num) o.num = o.num.replace(/^1\./, ""); };
doc.tokens.forEach((t) => own(t.meta)); doc.labels.forEach(own); doc.heads.forEach(own);
const R = render(doc, { docs: [doc], href: () => "", dir: path.dirname(path.resolve(file)) }), word = L ? "Solution" : "풀이";
for (const e of R.errors) console.log(`formula: ${e}`);
if (R.errors.length || R.html.includes('class="bad"')) stop(`${R.errors.length || "a"} formula or reference to correct first`);
const open = (h) => h.replace(/<section class="blk solution" id="[^"]*"><button[^>]*><span>([\s\S]*?) 열기<\/span>[\s\S]*?<template>|<section class="blk solution" id="[^"]*"><button[^>]*><span>Show solution([\s\S]*?)<\/span>[\s\S]*?<template>/g, (_, ko, en) => `<section class="blk solution"><p class="blk-h"><b>${ko ?? `${word}${en}`}</b></p>`).replace(/<\/template><\/section>/g, "</section>");
const shut = (h) => h.replace(/<section class="blk solution"[\s\S]*?<\/template><\/section>\n?/g, "");

/* ---------- the page ---------- */
const url = (f) => pathToFileURL(f).href, COLOURS = ["#8a5a12", "#2456a6", "#1c7565", "#7a3f9d", "#b03a2e", "#3d6b1f", "#4a5568"];
const BASE = `@page{size:A4;margin:${sheet ? 0 : "18mm 19mm 16mm"}}*{box-sizing:border-box}html,body{margin:0;background:#fff;color:#111;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-family:Pretendard,"Pretendard Variable","Apple SD Gothic Neo","Malgun Gothic",sans-serif;word-break:keep-all;overflow-wrap:break-word}a{color:inherit;text-decoration:none}.nb{white-space:nowrap}
p{margin:0}.eq{display:flex;align-items:center}.eq-m{flex:1;min-width:0}.katex-display{margin:0}table{border-collapse:collapse}img,svg{max-width:100%}.fig text{font-family:inherit}`;
const PAPER = `body{font-size:${doc.meta.size || 10.5}pt;line-height:1.62}header{border-top:1.1pt solid;border-bottom:1.1pt solid;padding:2.6mm 0 2.4mm;margin-bottom:6mm;display:flex;justify-content:space-between;align-items:baseline;gap:6mm}header h1{font-size:1.35em;margin:0}header span{color:#444}
p,ul,ol,.eq,table,figure{margin:0 0 .7em}h2{font-size:1.18em;margin:1.5em 0 .6em;break-after:avoid}h3{font-size:1.05em;margin:1.2em 0 .5em;break-after:avoid}.hn{margin-right:.35em}ul,ol{padding-left:1.5em}li{margin:.2em 0}
.blk{margin:0 0 1.2em}.blk-h{margin-bottom:.3em;break-after:avoid}.blk-h b{margin-right:.35em}.solution{border-left:.7pt solid #999;padding-left:4mm;margin-left:.5mm}.problem+.solution{margin-top:-.4em}.caution,.remark{border-left:2pt solid #444;padding-left:4mm}
td,th{border:.5pt solid #999;padding:.25em .6em;text-align:left}figure{text-align:center;break-inside:avoid}figure svg,figure img{max-height:80mm;width:auto;height:auto;max-width:90%}figcaption{font-size:.88em}.eq{break-inside:avoid}.fig{--c:#111}
.fig text{font-size:14px;fill:#111}.foot{margin-top:8mm;color:#666;font-size:.85em}`;
const SHEET = `body{font-size:${doc.meta.size || 7.3}pt;line-height:1.4}.page{width:210mm;height:296.8mm;padding:6mm 6.5mm 6.5mm;position:relative;overflow:hidden;display:flex;flex-direction:column;break-after:page}.page:last-of-type{break-after:auto}
header{display:flex;align-items:baseline;justify-content:space-between;border-bottom:1.2pt solid;padding-bottom:1.1mm;margin-bottom:2mm}header h1{font-size:12pt;margin:0}header span{font-size:7pt;color:#444}
.cols{flex:1;min-height:0;display:grid;grid-template-columns:repeat(3,1fr);column-gap:3mm}.col{min-height:0;min-width:0;overflow:hidden}#pool{width:63.66mm}
.box{border:.6pt solid var(--c);border-radius:1.2mm;margin:0 0 1.7mm;overflow:hidden}.box h2{margin:0;padding:.5mm 1.5mm;background:var(--c);color:#fff;font-size:1.08em;line-height:1.35}.box h2 i{font-style:normal;background:rgba(255,255,255,.24);border-radius:.7mm;padding:0 .9mm;margin-right:1mm}.bd{padding:.9mm 1.4mm .7mm}
.bd p,.bd ul,.bd ol,.bd table,.bd figure{margin:0 0 .6mm}.bd h3{font-size:1em;margin:.8mm 0 .3mm;color:var(--c)}.bd .hn{display:none}.bd ul{list-style:none;padding:0}.bd ol{padding-left:3.2mm}.bd ul>li{padding-left:2mm;position:relative}.bd ul>li:before{content:"";position:absolute;left:.3mm;top:.6em;width:.9mm;height:.9mm;border-radius:50%;background:var(--c)}
.bd .eq{background:color-mix(in srgb,var(--c) 9%,#fff);border-left:1.5pt solid var(--c);border-radius:.6mm;padding:.9mm 1mm;margin:.5mm 0 .8mm}.bd .katex{font-size:1.06em}.bd blockquote{margin:0 0 .7mm;background:#f1f1f4;border-radius:.7mm;padding:.3mm 1mm;font-size:.94em}.bd blockquote p{margin:0}.bd blockquote b,.bd blockquote strong{color:var(--c)}
.bd table{width:100%;font-size:.94em}.bd td,.bd th{border:.4pt solid #ccc;padding:.2mm .7mm;text-align:left}.bd .blk-h{display:inline;margin-right:1mm}.bd figcaption{font-size:.9em}.foot{position:absolute;bottom:2.3mm;left:6.5mm;right:6.5mm;font-size:5.6pt;color:#777;display:flex;justify-content:space-between}`;
const PACK = `document.fonts.ready.then(()=>{const pool=document.getElementById("pool"),tpl=document.getElementById("tpl").content.firstElementChild,C=[];let i=0;const page=()=>{const p=tpl.cloneNode(true);document.body.insertBefore(p,pool);C.push(...p.querySelectorAll(".col"))},over=c=>c.scrollHeight>c.clientHeight+1;page();
for(const b of [...pool.children]){C[i].append(b);if(over(C[i])&&C[i].children.length>1){i++;if(!C[i])page();C[i].append(b)}}pool.remove();const P=document.querySelectorAll(".page");P.forEach((p,k)=>p.querySelector(".no").textContent=(k+1)+" / "+P.length);
const r=document.createElement("pre");r.id="report";r.hidden=true;r.textContent=JSON.stringify(C.map(c=>{const a=c.getBoundingClientRect(),e=c.lastElementChild;return[e?Math.round(100*(e.getBoundingClientRect().bottom-a.top)/a.height):0,Math.max(0,c.scrollHeight-c.clientHeight-1),[...c.querySelectorAll(".eq-m")].filter(x=>x.scrollWidth>x.clientWidth+2).length]}));document.body.append(r)});`;
function write(name, html) {
  const boxes = () => html.split(/(?=<h2 )/).filter((h) => h.startsWith("<h2 ")).map((h) => h.replace(/^<h2 [^>]*>(?:<span class="hn">.*?<\/span> )?([\s\S]*?)<\/h2>/, (_, t) => { const m = /^(§\s*(\d+)[\d.–-]*)\s*([\s\S]*)$/.exec(t); return `<section class="box" style="--c:${COLOURS[m ? 1 + ((m[2] - 1) % 6) : 0]}"><h2>${m ? `<i>${m[1]}</i>${m[3]}` : t}</h2><div class="bd">`; }) + "</div></section>").join("\n");
  const body = sheet ? `<template id="tpl"><div class="page"><header><h1>${esc(title)}</h1><span>${esc(sub)}</span></header><div class="cols"><div class="col"></div><div class="col"></div><div class="col"></div></div><div class="foot"><span>${esc(foot)}</span><span class="no"></span></div></div></template><div id="pool">${boxes()}</div><script>${PACK}</script>`
    : `<header><h1>${esc(title)}</h1><span>${esc(sub)}</span></header>${html}${foot ? `<p class="foot">${esc(foot)}</p>` : ""}`;
  const page = path.join(tmp, `${name}.html`), out = path.join(path.dirname(file), `${name}.pdf`);
  fs.writeFileSync(page, `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>${esc(title)}</title><base href="${url(path.dirname(path.resolve(file)))}/"><link rel="stylesheet" href="${url(path.join(ENGINE, "theme/fonts/pretendard.css"))}"><link rel="stylesheet" href="${url(path.join(path.dirname(ENGINE), "node_modules/katex/dist/katex.min.css"))}"><style>${BASE}${sheet ? SHEET : PAPER}</style></head><body>${body}</body></html>`);
  let bad = "";
  if (sheet) {
    const r = JSON.parse((/<pre id="report"[^>]*>([^<]*)/.exec(browser("--dump-dom", url(page))) || stop("the page did not finish: try again"))[1]);
    console.log(`columns filled: ${r.map((c) => `${c[0]}%`).join(" ")}`);
    if (r.some((c) => c[1])) bad = `column ${r.findIndex((c) => c[1]) + 1} runs over by ${Math.max(...r.map((c) => c[1]))} px: split that box or lower "size"`;
    else if (r.some((c) => c[2])) bad = `a formula in column ${r.findIndex((c) => c[2]) + 1} is wider than the column: break it with aligned`;
  }
  browser("--no-pdf-header-footer", "--generate-pdf-document-outline", `--print-to-pdf=${path.resolve(out)}`, url(page));
  console.log(`${path.relative(ROOT, path.resolve(out)).replace(/^(\.\.[\\/])+.*$/, path.resolve(out))}  ${(fs.statSync(out).size / 1024).toFixed(0)} KB`);
  if (bad) stop(bad);
}
const name = path.basename(file).replace(/\.md$/i, "");
try { if (!sheet && R.html.includes('class="blk solution"')) { write(name, shut(R.html)); write(`${name}-solutions`, open(R.html)); } else write(name, open(R.html)); } finally { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5 }); }
