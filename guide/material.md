# Reading the material

How each kind of file is read, and what to trust. For the writing: `guide/notes.md`. Everything here goes into `courses/<term>/<id>/sources/`, which git ignores.

| Comes as | Read it like this | Mind |
|---|---|---|
| Handwriting of the teacher or the person (GoodNotes, Notability, iPad PDF) | `pdftoppm -r 110 -png file.pdf /tmp/h`, look at every page; `-r 200` and a crop where it is dense | its text layer is junk: never `pdftotext`. The title on page 1 names the lecture, the file name may not. A later export can repeat all earlier pages: take each page once |
| Slides (Keynote, PowerPoint as PDF) | `pdftotext -layout`; pages with plots, diagrams or tables also as images | a deck often covers several classes and more than the class reached |
| Typed notes the teacher posted | `pdftotext -layout`, formulas you rely on as images | reference only, unless nothing else records that class |
| Photos of the board | look at the image | one board of several; put it together with the recording |
| Recording or a link to one | `guide/recordings.md` | what was said but not written, where the class stopped, hints for the exam |
| Problem sheet | `pdftotext -layout`, then the pages as images | fractions can come out upside down in the text; symbols may differ from the lectures |
| Photos of an exam | image | `guide/exam.md` |
| A zip from older students | list it first. Korean names may come out garbled: names stored in UTF-8 without the flag (Python: `name.encode("cp437").decode("utf-8")`) | which year, which pages are problems, official solutions, other students' answers |
| Book as text from OCR | words are fine, formulas and numbers are not | rebuild a formula from context and the printed answer, and say that you did |
| A file with an id for a name | `file x`, `pdfinfo x`, first page as image; then give it a real name | two identical files: `cmp` |

Mac: Korean folder names are stored decomposed (NFD). A name you type may not match: `ls`, then use the name as listed. Files in iCloud Drive may still have to be downloaded: open the folder once.

## When sources disagree

1. What happened in class: handwriting of that class, then the recording.
2. The teacher's posted notes.
3. A textbook: only to check.

A course taught from handouts or slides: they are the class.

## Gaps

- Nothing from a class: say so, and ask once. If the person wants it anyway, rebuild it from where the neighbours stop and start, and name the evidence in the report.
- Nothing ahead of the class. "미리 써 줘": write it, `title: … (예정)`, and after the class compare and take the word out.
- The day of a lecture is the day of the class, not of the file.

## Short requests

| Said | Means |
|---|---|
| "강의노트 업데이트해" | every lecture with material that is not in the notes yet, all languages, published |
| a file without a word | find out what it is, do the obvious, say what you took it for |
| "녹음 있어" and a link | transcript, then check that lecture against it |
