// node engine/test/plain.mjs [dist]    What a reader copies has to stand on its own.
// Every formula in the text that the viewers hand out (dist/**/text/*.json) is typeset again with no macros at all:
// a command of this site left in it (\ket, \dd, …) would break wherever it is pasted.
import fs from "node:fs";
import path from "node:path";
import katex from "katex";
import { MACROS } from "../md.mjs";

const DIST = path.resolve(process.argv[2] || "dist");
const FORMULA = /\$\$([\s\S]+?)\$\$|\$([^$\n]+)\$/g;
const files = [];
(function walk(d) {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, f.name);
    if (f.isDirectory()) walk(p);
    else if (f.name.endsWith(".json") && path.basename(d) === "text") files.push(p);
  }
})(DIST);

let formulas = 0, bad = [], ours = new Map();
const names = Object.keys(MACROS);
for (const f of files) {
  const doc = JSON.parse(fs.readFileSync(f, "utf8"));
  for (const s of [...(doc.sections || []), ...(doc.source ? [{ text: doc.source }] : [])]) {
    for (const m of String(s.text || "").matchAll(FORMULA)) {
      const tex = (m[1] || m[2]).replace(/\\tag\{[^}]*\}/g, "").trim();
      formulas++;
      for (const n of names) if (new RegExp(`${n.replace("\\", "\\\\")}(?![a-zA-Z])`).test(tex)) ours.set(n, (ours.get(n) || 0) + 1);
      try { katex.renderToString(tex, { displayMode: !!m[1], throwOnError: true, strict: "ignore", macros: {} }); } catch (e) { if (bad.length < 10) bad.push([path.relative(DIST, f), tex.slice(0, 90), e.message.split("\n")[0].slice(0, 90)]); }
    }
  }
}
console.log(`${files.length} documents, ${formulas} formulas`);
if (ours.size) console.log("this site's own commands are still in them:", [...ours].map(([n, c]) => `${n} ×${c}`).join(", "));
for (const [f, tex, why] of bad) console.log(`${f}\n  ${tex}\n  ${why}`);
if (ours.size || bad.length) { console.log(`${ours.size + bad.length} to fix`); process.exit(1); }
console.log("ok, plain");
