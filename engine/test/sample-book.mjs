// A made-up textbook as a PDF, to test what reads textbooks (engine/scan-book.mjs) without one. Every sentence here is ours.
import * as mupdf from "mupdf";

const TALK = ["A cart rolls along a straight track and its position is read every second.", "The reading is plotted against time and the slope of the line gives the speed.", "When the slope changes the cart is being pushed, and the push can be measured.", "We repeat the run with a heavier cart and compare the two lines.", "Friction is small here, which a second run without the push confirms.", "Nothing in the argument depends on the colour of the cart."];
const ASK = [["A cart passes two marks that are 3 m apart in 2 s.", "Find its speed."], ["A spring of stiffness 40 N/m holds a mass of 0.1 kg.", "(a) Find the frequency.", "(b) Say what happens to it when the mass is doubled.", "(c) Draw the position against time for two periods."], ["Two carts of equal mass meet and stick together.", "Find the speed afterwards."], ["A ball falls from 5 m.", "(a) How long does it take?", "(b) How fast is it at the end?"]];
const esc = (s) => s.replace(/[\\()]/g, "\\$&");

/** style: "one" 1. 2. 3., "two" 1.1 1.2, "word" Problem 1.1; cols: problems in two columns; outline: with bookmarks.
 *  → { pdf, truth: [{ n, p, y }], chapters: [page …] } */
export function sampleBook({ style = "one", cols = false, outline = true, each = 9, sheet = [500, 700] } = {}) {
  const doc = new mupdf.PDFDocument(), F1 = doc.addSimpleFont(new mupdf.Font("Helvetica")), F2 = doc.addSimpleFont(new mupdf.Font("Helvetica-Bold")), [W, H] = sheet, truth = [], chapters = [], marks = [], LEAD = 14;
  let ops = "", no = 0, y = 0, head = "";
  const left = () => (no % 2 ? 50 : 90), put = (s, x, size = 10, bold = false, at = y) => { ops += `BT /${bold ? "F2" : "F1"} ${size} Tf ${x} ${H - at} Td (${esc(s)}) Tj ET\n`; };
  const close = () => { if (!no) return; const keep = y; y = 34; put(String(no - 4 > 0 ? no - 4 : ""), no % 2 ? W - 60 : 60, 9); put(head, W / 2 - 60, 9); y = keep; doc.insertPage(-1, doc.addPage([0, 0, W, H], 0, { Font: { F1, F2 } }, ops)); ops = ""; };
  const open = () => { close(); no++; y = 80; }, line = (s, x = left(), size = 10, bold = false) => { if (y > H - 70) open(); put(s, x === null ? left() : x, size, bold); y += size * 1.4; };
  for (let i = 0; i < 4; i++) { open(); line(i ? `Front matter, page ${i + 1}` : "A Small Book of Carts", null, i ? 10 : 22, !i); }
  for (let c = 1; c <= 3; c++) {
    const name = ["Straight Lines", "Springs", "Meetings"][c - 1]; head = ""; open(); head = name; chapters.push(no); marks.push([`${c} ${name}`, no, 0]); line(`Chapter ${c}`, null, 16, true); y += 6; line(name, null, 20, true); y += 20;
    for (let s = 1; s <= 3; s++) {
      y += 12; if (y > H - 120) open(); marks.push([`${c}.${s} Part ${s} of the run`, no, y - 12]); line(`${c}.${s} Part ${s} of the run`, null, 12, true); y += 4;
      for (let k = 0; k < 26; k++) line(TALK[(k * 5 + s + c) % TALK.length]);
      line("1. The list in the text that is no problem."); line("2. Its second entry."); y += 6;
    }
    y += 16; if (y > H - 160) open(); line("Problems", left() + 150, 13, true); y += 8;
    let col = 0; const top = { [no]: y }, wide = 205, tag = (k) => (style === "one" ? `${k}.` : style === "two" ? `${c}.${k}` : `Problem ${c}.${k}`);
    for (let k = 1; k <= each; k++) {
      const T = ASK[(k + c - 1) % ASK.length], need = T.length * LEAD + 6;
      if (y + need > H - 70) { if (cols && !col) { col = 1; y = top[no]; } else { open(); col = 0; top[no] = y; } }
      const x = left() - (cols ? 30 : 0) + (cols ? col * (wide + 15) : 0), size = cols ? 7 : 10;
      truth.push({ n: `${c}.${k}`, p: no, y: (y - size) / H }); put(tag(k), x, size, true); T.forEach((t, i) => { put(t, x + (style === "word" ? 62 : 24), size); y += LEAD; }); y += 6;
    }
    if (cols) y = H - 60;
  }
  close(); doc.insertPage(-1, doc.addPage([0, 0, W, H], 0, { Font: { F1, F2 } }, `BT /F2 16 Tf 60 620 Td (Index) Tj ET`));
  if (outline) { const it = doc.outlineIterator(); for (const [t, p, at] of marks) it.insert({ title: t, uri: `#page=${p}&zoom=100,0,${Math.round(at)}`, open: false }); }
  return { pdf: Buffer.from(doc.saveToBuffer("").asUint8Array()), truth, chapters, pages: no + 1 };
}
