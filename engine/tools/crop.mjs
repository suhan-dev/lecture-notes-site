// npm run crop -- <pdf> <page>                      a picture of that page, with a grid in points, beside the PDF (to read the box off)
// npm run crop -- <pdf> <page> <x0,y0,x1,y1> <out>  that piece of the page: .svg keeps the lines and letters as they are, .png is a picture
//
// A figure that already exists is cut out of the PDF, not drawn again: the lines, the letters and the colours stay the original's.
// Only your own material (guide/figures.md). The numbers are points from the top left corner, as the grid of the preview shows them.
import fs from "node:fs";
import path from "node:path";
import * as mupdf from "mupdf";
import { ROOT } from "../config.mjs";

const [file, no, box, out] = process.argv.slice(2);
if (!file || !no) { console.log("npm run crop -- <pdf> <page> [x0,y0,x1,y1] [out.svg|out.png]"); process.exit(1); }
const doc = mupdf.Document.openDocument(fs.readFileSync(file), "application/pdf");
if (+no < 1 || +no > doc.countPages()) { console.log(`${file} has ${doc.countPages()} pages`); process.exit(1); }
const page = doc.loadPage(+no - 1), b = page.getBounds();
const picture = (scale, shift = [0, 0], size = null) => { // the page, or the piece of it at shift, drawn scale times as large
  const m = mupdf.Matrix.concat(mupdf.Matrix.translate(-shift[0], -shift[1]), mupdf.Matrix.scale(scale, scale));
  if (!size) return page.toPixmap(m, mupdf.ColorSpace.DeviceRGB, false, true);
  const pix = new mupdf.Pixmap(mupdf.ColorSpace.DeviceRGB, [0, 0, Math.ceil(size[0] * scale), Math.ceil(size[1] * scale)], false);
  pix.clear(255);
  const dev = new mupdf.DrawDevice(m, pix);
  page.run(dev, mupdf.Matrix.identity);
  dev.close();
  return pix;
};

if (!box) { // the preview, with a line every 50 points and a lighter one every 10
  const scale = 2, pix = picture(scale);
  const w = pix.getWidth(), h = pix.getHeight(), n = pix.getNumberOfComponents(), stride = pix.getStride(), px = pix.getPixels();
  const paint = (x, y, dark) => { const i = y * stride + x * n; if (i < 0 || i + 2 >= px.length) return; px[i] = dark ? 220 : 120; px[i + 1] = dark ? 60 : 160; px[i + 2] = dark ? 60 : 255; };
  for (let p = 0; p <= b[2]; p += 10) { const x = Math.round(p * scale), big = p % 50 === 0; for (let y = 0; y < h; y += big ? 1 : 3) paint(x, y, big); }
  for (let p = 0; p <= b[3]; p += 10) { const y = Math.round(p * scale), big = p % 50 === 0; for (let x = 0; x < w; x += big ? 1 : 3) paint(x, y, big); }
  const name = out || path.join(ROOT, "preview", `${path.basename(file, ".pdf")}-p${no}.png`); // preview/ is not kept (.gitignore)
  fs.mkdirSync(path.dirname(path.resolve(name)), { recursive: true });
  fs.writeFileSync(name, pix.asPNG());
  console.log(`${name}  page ${no} of ${doc.countPages()}, ${Math.round(b[2])} × ${Math.round(b[3])} points, a dark line every 50`);
  process.exit(0);
}

const [x0, y0, x1, y1] = box.split(/[,\s]+/).map(Number);
if (![x0, y0, x1, y1].every(Number.isFinite) || x1 <= x0 || y1 <= y0) { console.log("the box is x0,y0,x1,y1 in points, from the top left corner"); process.exit(1); }
if (!out) { console.log("say where it goes: out.svg (lines and letters as they are) or out.png (a picture)"); process.exit(1); }
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
const size = [x1 - x0, y1 - y0];
if (out.endsWith(".png")) {
  fs.writeFileSync(out, picture(4, [x0, y0], size).asPNG()); // four times, so it stays sharp on a good screen
} else {
  const buf = new mupdf.Buffer(), writer = new mupdf.DocumentWriter(buf, "svg", "text=path");
  const dev = writer.beginPage([0, 0, size[0], size[1]]);
  page.run(dev, mupdf.Matrix.translate(-x0, -y0));
  dev.close(); writer.endPage(); writer.close();
  const svg = buf.asString();
  fs.writeFileSync(out, svg);
  if (svg.length > 300000) console.log(`  ${Math.round(svg.length / 1000)} kB: mostly letters, whose outlines are heavy → a smaller box, or the same call with .png`);
}
console.log(`${out}  ${Math.round(size[0])} × ${Math.round(size[1])} points of page ${no}`);
