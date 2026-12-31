// npm run draw -- <figure.mjs>…    Runs a figure script and writes the .svg beside it. API: guide/figures.md
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const upright = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/[\d()+\u2212=,./]+/g, '<tspan class="tn">$&</tspan>'); // digits and signs stand, letters lean
const n = (v) => String(Math.round(v * 10) / 10);

class Drawing {
  constructor(lang) { this.lang = lang; this.out = []; this.size(440, 270); this.view([0, 440], [270, 0], 0); }
  size(w, h) { this.w = w; this.h = h; return this; }
  // data range → the frame inside the drawing. pad: number or [top, right, bottom, left]
  view(x, y, pad = [14, 14, 32, 34]) {
    const [t, r, b, l] = Array.isArray(pad) ? pad : [pad, pad, pad, pad];
    Object.assign(this, { x, y, box: { l, r: this.w - r, t, b: this.h - b } });
    return this;
  }
  X(v) { const { l, r } = this.box; return l + ((v - this.x[0]) / (this.x[1] - this.x[0])) * (r - l); }
  Y(v) { const { t, b } = this.box; return b - ((v - this.y[0]) / (this.y[1] - this.y[0])) * (b - t); }
  at([x, y]) { return [this.X(x), this.Y(y)]; }
  pick(s) { return typeof s === "string" ? s : s[this.lang] ?? s.ko; }
  raw(s) { this.out.push(s); return this; }
  path(pts, cls = "a", close = false) { return this.raw(`<path class="${cls}" d="M${pts.map((p) => this.at(p).map(n).join(" ")).join("L")}${close ? "Z" : ""}"/>`); }
  line(p, q, cls = "a") { return this.path([p, q], cls); }
  curve(f, cls = "c", [from, to] = this.x, steps = 200) {
    const [lo, hi] = [...this.y].sort((a, b) => a - b), m = (hi - lo) * .02;
    let run = [];
    const flush = () => { if (run.length > 1) this.path(run, cls); run = []; };
    for (let i = 0; i <= steps; i++) {
      const x = from + ((to - from) * i) / steps, y = f(x);
      if (Number.isFinite(y) && y >= lo - m && y <= hi + m) run.push([x, y]); else flush();
    }
    flush();
    return this;
  }
  area(f, g = () => 0, [from, to] = this.x, cls = "cf") {
    const xs = Array.from({ length: 121 }, (_, i) => from + ((to - from) * i) / 120);
    return this.path([...xs.map((x) => [x, f(x)]), ...xs.reverse().map((x) => [x, g(x)])], cls, true);
  }
  dot(p, cls = "k", r = 4) { const [x, y] = this.at(p); return this.raw(`<circle class="${cls}" cx="${n(x)}" cy="${n(y)}" r="${r}"/>`); }
  arrow(p, q, cls = "a") {
    const [x1, y1] = this.at(p), [x2, y2] = this.at(q), t = Math.atan2(y2 - y1, x2 - x1), s = 9;
    const w = (a) => `${n(x2 - s * Math.cos(t + a))} ${n(y2 - s * Math.sin(t + a))}`;
    return this.raw(`<path class="${cls}" d="M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}M${w(.42)}L${n(x2)} ${n(y2)}L${w(-.42)}"/>`);
  }
  // s: "words" or { ko, en }; dx, dy in drawing units; cls: mid | end | tc (blue)
  text(p, s, cls = "", dx = 0, dy = 0) {
    const [x, y] = this.at(p);
    return this.raw(`<text${cls ? ` class="${cls}"` : ""} x="${n(x + dx)}" y="${n(y + dy + 5)}">${this.pick(s).replace(/&/g, "&amp;").replace(/</g, "&lt;")}</text>`);
  }
  // a symbol in math italics with at most one _sub and one ^sup: "x_0", "E_{n}", "r^2"
  math(p, s, cls = "", dx = 0, dy = 0) {
    const m = /^(.+?)(?:_\{?([^{}^]+)\}?)?(?:\^\{?([^{}]+)\}?)?$/.exec(s), [x, y] = this.at(p);
    const small = (t, d) => (t ? `<tspan dy="${d}" font-size="13">${upright(t)}</tspan>` : "");
    return this.raw(`<text class="${`ti ${cls}`.trim()}" x="${n(x + dx)}" y="${n(y + dy + 5)}">${upright(m[1])}${small(m[2], 5)}${small(m[3], m[2] ? -13 : -8)}</text>`);
  }
  // light axes through the lower left corner (or through 0 with cross: true), with names at their ends
  axes(xname = "", yname = "", { cross = false } = {}) {
    const y0 = cross ? 0 : this.y[0], x0 = cross ? 0 : this.x[0];
    this.arrow([this.x[0], y0], [this.x[1], y0], "b").arrow([x0, this.y[0]], [x0, this.y[1]], "b");
    if (xname) this.math([this.x[1], y0], xname, "end", 0, 20);
    if (yname) this.math([x0, this.y[1]], yname, "end", -10, 6);
    return this;
  }
  xtick(v, s) { const y = this.y[0]; return this.raw(`<path class="b" d="M${n(this.X(v))} ${n(this.Y(y))}v5"/>`).math([v, y], s, "mid", 0, 18); }
  ytick(v, s) { const x = this.x[0]; return this.raw(`<path class="b" d="M${n(this.X(x))} ${n(this.Y(v))}h-5"/>`).math([x, v], s, "end", -9, 1); }
  svg() { return `<svg viewBox="0 0 ${this.w} ${this.h}" xmlns="http://www.w3.org/2000/svg">\n${this.out.join("\n")}\n</svg>\n`; }
}

for (const file of process.argv.slice(2)) {
  const { default: draw } = await import(pathToFileURL(path.resolve(file)).href);
  const made = {};
  for (const lang of ["ko", "en"]) { const d = new Drawing(lang); draw(d); made[lang] = d.svg(); }
  const base = file.replace(/\.mjs$/, "");
  fs.writeFileSync(`${base}.svg`, made.ko);
  if (made.en !== made.ko) fs.writeFileSync(`${base}.en.svg`, made.en);
  else fs.rmSync(`${base}.en.svg`, { force: true });
  console.log(`${base}.svg${made.en !== made.ko ? " + .en.svg" : ""}`);
}
