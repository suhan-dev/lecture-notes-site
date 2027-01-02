# Terms, courses, PDF documents

`npm run new -- course 2027-1 mechanics "일반역학" "Classical Mechanics"` makes the folder and enters it in `site.json` (and the term, newest first; the first page shows the terms of the newest year, older ones are behind "이전 학기 보기"). Id: short, English, it is the address and stays. Then:

| `course.json` | |
|---|---|
| `name`, `name_en` | as in the course catalogue |
| `prof`, `prof_short` | "홍길동 교수"; short form for the first page only if two sections share a name |
| `languages` | `["ko"]`, `["en"]` or both; the first is what opens. Default in `site.json` |
| `note` | the line in place of the notes on the first page while there are none, rarely needed |
| `figure` | name of a ready drawing; better your own `figure.svg` (`guide/figures.md`, last paragraph) |
| `color` | the cloth of its cover, its links and its homework: blue, copper, green, violet, teal, rose, ochre, navy, olive, red, slate. Without it the next one of the term |
| `private` | `true`: only the owner sees it, also on the first page. Its address begins with `/me/` |
| `etl` | number of the course on eTL, written by `npm run etl` or `npm run hw` |
| `pdfs` | documents, below |

Order of courses: the order in `site.json`. Name of the site: `name` there.

**A PDF document** (LaTeX notes, a problem book) gets a page-by-page viewer with contents, search, language switch and the place where one stopped reading. Put the file in `pdf/` and add to `pdfs`:

```json
{ "id": "solutions", "tab": "풀이", "ko": "Solutions-KO.pdf", "en": "Solutions-EN.pdf", "solutions": true }
```

`tab`: 1–5 letters. One language is enough. `"solutions": true` hides solutions behind a button, one by one, each closable again; it needs PDF bookmarks that begin with 풀이 / Solution. Under 25 MB each. PDF bookmarks become the contents; both languages need the same bookmark numbers. Lecture notes themselves are Markdown, not PDF: they read well on a phone and cost less to change. If the person wants them in LaTeX after all: `guide/latex.md`.

Put the source beside the PDF, under the same name: `Solutions-KO.tex` (flattened, one file, no `\input`) or `Solutions-KO.md`. The build reads the words from it, so that a drag over the page copies the formulas as LaTeX and the question window reads a section rather than the picture of it. Without it the viewer still works, from the PDF's own text.

**A finished site** (`site/index.html` in the course folder) is published as it is. `docs` in `course.json` lists what is in it: `[{ "tab": "강의노트" }, { "tab": "문제풀이", "at": "?doc=problems", "key": "docs.problems", "private": true }]`: `at` its address in the viewer, `key` its place in `manifest.json` (for the number of pages), `private` only the owner is shown it. Its homework stands at `/me/<term>/<id>/hw/`.

**The textbooks of a course**: `"textbooks": [{ "id": "goldstein", "name": "Goldstein 3판", "full": "Goldstein, Poole, Safko, Classical Mechanics, 3판" }]` in `course.json`. `name` is short (author, edition), `full` stands on `/books/` and above the book. It names the book only: each person picks a PDF of their own, which stays with them, and can add others with "PDF 올리기". The same `id` in two courses is one book. Name a book only when the syllabus or the lecture names it. Never put the PDF here.

**A textbook with worked answers** (`index.json` and `answers/` in `books/<id>/`): `guide/textbook.md`.

**A book only for the owner**: `books/<id>/book.json` with `name`, `note` (the line under it), and the id in `books` of `site.json`. `"course": "2027-1/mechanics"` puts it beside that course. Always private, address `/me/books/<id>/`. Either a finished viewer, its files in `books/<id>/site/` (only relative links inside), or PDFs like a course's: `languages`, `pdfs` and the files in `books/<id>/pdf/`, source beside them.

`npm run ship -- "<id>: new course"`.
