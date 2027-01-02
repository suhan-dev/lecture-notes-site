# Notes as a typeset PDF (LaTeX)

Only when the person wants it: to print, to hand around as one file, or because they write LaTeX already. The Markdown lectures of `guide/notes.md` stay the normal way: they read better on a phone, cost half as much to write and change, and print too (browser, Print). A course has one of the two as its notes, not both.

Needs XeLaTeX and the fonts Nanum Myeongjo and Nanum Gothic on the person's computer: Mac `brew install --cask mactex-no-gui font-nanum-myeongjo font-nanum-gothic`, Windows MiKTeX or TeX Live and the fonts from hangeul.naver.com, Linux `texlive-xetex texlive-lang-korean texlive-latex-extra fonts-nanum`. 1–6 GB: ask first.

1. `npm run latex -- new <term>/<id>` puts `coursenotes.sty`, `figures.tex` and a worked sample `notes-ko.tex` (and `notes-en.tex`) into `courses/<term>/<id>/latex/`. Read the sample once: the head of each file lists its rules. Replace its text.
2. Write. One document a language, ordered by topic, growing through the term:
   - new material goes into the part it belongs to; `\partdivider{제2부 --- …}` only for a new topic. Sections count through all parts, and a published number never changes: the site, the references and the reader's own notes rest on it.
   - `\lecturebreak[2027-03-09]{제3강}` where that class begins, `\sourcenote{…}` under it, one new row in the table of lectures.
   - both languages in one go: same sections, formulas, figures and `\label`s in the same order.
   - figures are macros in `figures.tex`, grey, lines told apart by style; every word in them is a `\lbl…` macro set in both files. Curves are computed from the formula in the caption.
   - what the class did not give: `\scribe{…}`. A trap: `caution`. A result: `keybox`.
   - what to write and how it reads: `guide/notes.md`, "What goes in", "Korean", "English".
3. `npm run latex -- <term>/<id>` builds, compares the two editions (labels, numbers), checks the particles after numbers, and puts PDF and source into `pdf/` and the document into `course.json`. It must end with `ok`.
4. Look at the new pages: `pdftoppm -r 80 -f 12 -l 15 -png courses/<term>/<id>/pdf/Notes-KO.pdf /tmp/p`. Lines too wide, a figure on the text, a heading alone at the foot.
5. `npm run check`, then `npm run ship -- "<id>: lecture 3"`. The viewer on the site shows contents, keeps the place across the two languages and copies formulas as LaTeX.

A problem book in LaTeX works the same way in a folder of its own; bookmarks that begin with 풀이 or Solution and `"solutions": true` close its solutions (`guide/course.md`). LaTeX notes the person has already: their PDF and the flattened source into `pdf/`, nothing else.
