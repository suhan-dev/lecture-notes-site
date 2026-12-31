# Terms, courses, PDF documents

`npm run new -- course 2027-1 mechanics "일반역학" "Classical Mechanics"` makes the folder and enters it in `site.json` (and the term, newest first; the first term is shown large as the current one). Id: short, English, it is the address and stays. Then:

| `course.json` | |
|---|---|
| `name`, `name_en` | as in the course catalogue |
| `prof`, `prof_short` | "홍길동 교수"; short form for the first page only if two sections share a name |
| `languages` | `["ko"]`, `["en"]` or both; the first is what opens. Default in `site.json` |
| `note` | replaces the line under the name on the first page, rarely needed |
| `figure` | name of a ready drawing; better your own `figure.svg` (`guide/figures.md`, last paragraph) |
| `private` | `true`: only the owner sees it, also on the first page. Its address begins with `/me/` |
| `etl` | number of the course on eTL, written by `npm run etl` or `npm run hw` |
| `pdfs` | documents, below |

Order of courses: the order in `site.json`. Name of the site: `name` there.

**A PDF document** (LaTeX notes, a problem book) gets a page-by-page viewer with contents, search, language switch and the place where one stopped reading. Put the file in `pdf/` and add to `pdfs`:

```json
{ "id": "solutions", "tab": "풀이", "ko": "Solutions-KO.pdf", "en": "Solutions-EN.pdf", "solutions": true }
```

`tab`: 1–5 letters. One language is enough. `"solutions": true` hides solutions behind a button, one by one, each closable again; it needs PDF bookmarks that begin with 풀이 / Solution. Under 25 MB each. PDF bookmarks become the contents; both languages need the same bookmark numbers. Lecture notes themselves are Markdown, not PDF: they read well on a phone and cost less to change.

Put the source beside the PDF, under the same name: `Solutions-KO.tex` (flattened, one file, no `\input`) or `Solutions-KO.md`. The build reads the words from it, so that a drag over the page copies the formulas as LaTeX and the question window reads a section rather than the picture of it. Without it the viewer still works, from the PDF's own text.

**A finished site** (`site/index.html` in the course folder) is published as it is.

**A book only for the owner**: `books/<id>/book.json` with `name`, `note` (the line under it), and the id in `books` of `site.json`. Always private, address `/me/books/<id>/`. Either a finished viewer, its files in `books/<id>/site/` (only relative links inside), or PDFs like a course's: `languages`, `pdfs` and the files in `books/<id>/pdf/`, source beside them.

`npm run ship -- "<id>: new course"`.
