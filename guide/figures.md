# Figures

Every figure is a small script beside its result: `notes/figures/<name>.mjs` → `npm run draw -- <that file>` → `<name>.svg` (and `<name>.en.svg` if it has words). Never write or edit svg by hand, never trace a source.

**A figure that already exists is cut out, not drawn again.** When the figure stands in a PDF of your own (your notes, your problem sets, your solutions), cut it from there, so that the lines, the letters and the colours stay the original's:

```
npm run crop -- <pdf> <page>                                 preview/<name>-p<page>.png, with a line every 50 points: read the box off it
npm run crop -- <pdf> <page> 180,640,580,690 notes/figures/carnot.cut.svg
```

The box is `x0,y0,x1,y1` in points from the top left corner. `.cut.svg` keeps the lines as lines; take `.cut.png` instead when the piece is mostly letters (the outlines of a font make a large file) or when the page is a photograph. A `.cut` figure goes into the lecture like any other, `![caption](figures/carnot.cut.svg)`; the site shows it as a picture on white paper, so it reads in the dark too.

Only your own material. Never cut from a textbook, a handout, slides or an exam: those do not go on the site at all (`AGENTS.md`). Draw it again with a script instead, and say in the caption what it follows.

```js
export default (d) => {
  d.view([0, 10], [-1, 1]);                          // data range x, y
  d.axes("t", "x");                                  // names at the ends; { cross: true } puts them through 0
  d.curve((t) => Math.exp(-t / 4) * Math.cos(2 * t), "c");
  d.xtick(Math.PI, "π").ytick(1, "x_0");
  d.text([5, 0.6], { ko: "감쇠", en: "decay" });     // same string in both languages: "RC"
};
```

All points are in data coordinates; calls chain.

| Call | |
|---|---|
| `size(440, 270)` | first line if the height must differ. Width stays 440 |
| `view([x0,x1],[y0,y1],[top,right,bottom,left])` | last one = margins in px, default 14 14 32 34. For a sketch without axes use margins 10 and ranges in the ratio of the size |
| `axes(x,y,{cross})` `xtick(v,"s")` `ytick(v,"s")` | few ticks, only values the text uses |
| `curve(f,cls,[from,to])` `area(f,g,[from,to])` | area between f and g (default 0) |
| `line(p,q,cls)` `arrow(p,q,cls)` `path([p,…],cls,closed)` `dot(p,cls,r)` | |
| `text(p,"s"|{ko,en},cls,dx,dy)` `math(p,"x_0",cls,dx,dy)` | dx, dy in px. math: one letter or word in italics with `_{}` and `^{}` |
| `X(x)` `Y(y)` `raw("<circle …/>")` | px of a value, and svg for the rare rest; classes only |

| Class | |
|---|---|
| `a` | ink line, the normal one |
| `b` | light thin line: axes, help lines. `b dash` broken |
| `c` | the one blue line: what the figure is about |
| `cf` `ck` `k` `p` | fill: light blue, blue, ink, paper |
| `tc` `mid` `end` | text: blue, centred, right-aligned |

Rules:
- One statement a figure, one blue thing (with its label in `tc`). At most 4 curves, told apart by labels beside them, no legend, no title inside.
- Computed from the formula of the text with the values in the caption. A pure sketch is called a sketch in the caption.
- Labels touch no line. Look at the result as an image (open it through `npm run preview`); move labels with new positions.
- Photo or measured picture of your own: png, jpg or webp under 600 kB in the same folder, used the same way.

Course drawing (first page): `courses/<term>/<id>/figure.svg` from `figure.mjs` with `d.size(240, 160).view(…, 12)`, no words, one `c` line, something the course really computes. Or the name of a ready one in `course.json`, `"figure"`: control, genchem, gr, matsci, oed, qft1, qft2, qm1, semidev-1, semidev-2, thermstat.
