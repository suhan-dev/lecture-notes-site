# How it works

Node, no framework. `npm run build` = check + `engine/build.mjs` → `dist/`.

| File | |
|---|---|
| `engine/config.mjs` | reads `site.json` and course folders |
| `engine/md.mjs` | Markdown + KaTeX → html; blocks, numbers, references, `MACROS`, `BLOCKS` |
| `engine/check.mjs` | the rules; a new rule goes here and in one guide |
| `engine/build.mjs` | course pages, lectures, PDF viewer settings; words of the interface in `T` |
| `engine/home.mjs` | first page, earlier terms, the cover of a course |
| `engine/lms.mjs`, `etl.mjs`, `hw.mjs` | reading eTL; material; homework → `homework/*.json` |
| `engine/hw-page.mjs`, `theme/hw.js`, `hw.css` | homework pages and the lists of it beside each course, all under `/me/` |
| `engine/features.mjs` | the parts a person can have or leave out (`features` in `site.json`): the questions, defaults, `on(site, id)`. `build.mjs`, `home.mjs`, `functions/api/book.js` and `settings.js` (`data-off`) follow it. A new part gets its line there, and its question is asked by `FOR-LLM.md` from then on |
| `engine/book.mjs`, `scan-book.mjs`, `book-page.mjs` | `npm run book`: finds the problems of a textbook (places only, never text), pictures with marks, answer forms; `book-page.mjs` makes the viewer's `book.js` and `ans/<lang>/<n>.html` from `index.json` and `answers/` |
| `engine/print.mjs` | `npm run print`: Markdown → PDF with the Chrome of the computer; paper, or boxes packed into columns in the page itself |
| `engine/latex.mjs`, `tools/latex/` | `npm run latex`: LaTeX notes, built and compared, put into `pdf/` |
| `engine/tools/recordings/` | captions and transcripts (`guide/recordings.md`) |
| `.claude/skills/lecture-notes/`, `.claude-plugin/`, `FOR-LLM.md`, `llms.txt` | the skill and the first conversation; the same in the template |
| `engine/draw.mjs`, `classes.mjs` | figure API |
| `functions/_middleware.js` | the door: sign-in, guests, `/me/` for the owner alone |
| `functions/api/`, `engine/server/` | settings page calls; Google token, sessions, guest list in D1 |
| `engine/server/ai.js`, `functions/api/ai\|ask\|chats.js` | question window: models and prices, keys, limits, what is sent |
| `engine/theme/ask.js`, `ask.css` | the window itself; reads the lecture's `text.json` (`sourceText` in `md.mjs`) |
| `engine/theme/style.css` | colours (`:root`, `[data-hue]` of a course), covers, figure classes, first page `.home` |
| `engine/theme/read.css`, `read.js` | course and lecture pages; contents, kept place, wide formulas, solutions: closed ones are only in a `<template>`, so they cannot be selected, found or copied |
| `engine/theme/pdf.html` | PDF viewer; `build.mjs` replaces its settings and nothing else |
| `engine/pdf.mjs`, `tex.mjs` | what a PDF holds (pages, bookmarks, lines and their places) and, where the source stands beside it, its text with the formulas as LaTeX |
| `engine/theme/pages.js` | lays that text over the pages of a viewer, so words can be picked and copied |
| `engine/theme/copy.js` | dragging over a lecture copies the formulas as LaTeX and leaves a closed solution behind |
| `engine/reader/` | the viewer for textbooks: `shelf.js` the books of each course and "PDF 올리기", `open.js` + `index.html` the page `/books/read/?b=<id>`, `reader.js` the viewer, `plain.js` contents and page numbers read out of any PDF, `store.js` the PDF in the browser and in the owner's account, `tour.js` the first steps, `guide-*.webp` the pictures of `/books/` (`engine/tools/guide/guide.mjs`) |
| `engine/theme/books.html` | how to read a textbook here, lower half of `/books/` |
| `engine/theme/keep.js` | the place where reading stopped, the language and the opened solutions, mirrored to the account (`functions/api/places.js`). A page that sets `window.keepLive` and listens to `keep:moved` follows the device used last while it stays open: asked on coming back and every 5 s (60 s after ten quiet minutes). A place is sent only after the reader did something on this page, so a page that merely opened never overwrites it |
| `engine/tools/ported.mjs` | made once: the text of the PDFs of a term, kept in `courses/<term>/<id>/text/` so the build need not read them again |
| `engine/tools/scan.mjs` | before a repository is made public: addresses, names, student numbers, keys, ids, deployed addresses, course material, and the same in the commits. Made-up values of the tests are counted apart |
| `engine/tools/crop.mjs` | `npm run crop`: a piece of a PDF of your own as `.cut.svg` (lines as lines) or `.cut.png`. `md.mjs` puts a `.cut` figure in as a picture, `read.css` gives it white paper, `check.mjs` leaves its own colours alone |
| `engine/tools/macros.mjs` | made once beside it: the own commands of a term's old repositories, into `courses/<term>/macros.json`, so the porting writes them out without the clones |
| `engine/theme/_headers` | noindex, caching |
| `engine/tools/` | made once: course drawings, icons, link picture |
| `engine/template.mjs` | copy without courses, for others. Then `node engine/tools/scan.mjs <folder> <your name> …` before it goes public |

Everything private is under `/me/`; nothing else may point to it. After any change of `functions/`, `engine/server/` or `_routes.json` run the tests:

```
node engine/test/token.mjs
npx wrangler pages dev dist --port 8788 --d1 DB --binding GOOGLE_CLIENT_ID=x --binding OWNER_EMAIL=owner@snu.ac.kr --persist-to <state>
node engine/test/door.mjs http://localhost:8788 <state>     (needs the content that engine/test/content.mjs makes)
```

A formula that leaves this site has to stand on its own: no command of ours and none of a package the typesetter has never heard
of (`FALLBACK` in `tex.mjs`), a command and the letter after it kept apart (`respace`), and, last, one that still cannot be read
stays as text instead of a formula (`onlyGood`). `node engine/test/plain.mjs` typesets every formula of `dist/**/text/*.json`
again with no macros at all; run it after any change of `tex.mjs`, `pdf.mjs`, `md.mjs` or a macro table (two minutes).

PDFs that were handed in are opened on the homework page by `theme/sent.js` with the pdf.js of `engine/pdfjs/` (served at `/lib/pdfjs/`), never by the browser's own viewer: Chrome can be set to download them, and a phone shows the first page only.

`node engine/test/hw.mjs` tests the homework run against a made-up Canvas; run it after any change of `hw.mjs` or `lms.mjs`.

The question window: start `node engine/test/models.mjs 8799` (stands in for both providers, costs nothing), add to the server `--binding ANTHROPIC_API_KEY=sk-ant-owner-key-000000000000000000 --binding ANTHROPIC_BASE_URL=http://127.0.0.1:8799 --binding OPENAI_BASE_URL=http://127.0.0.1:8799`, then `node engine/test/ask.mjs http://localhost:8788 <state> http://127.0.0.1:8799`.

Textbooks: everybody puts in PDFs of their own, and the site never hands one on. A guest's PDF stays in that browser (IndexedDB); only the list of names, the place and the notes go to the account (`rd-…` keys of `keep.js`). The owner's PDFs are also kept in D1 in 512 KB pieces (`functions/api/book.js`, owner only; 300 MB in all, then a book stays on its device), so they open on every device; with the part `sync` off the owner is treated like a guest. Two accounts in one browser are kept apart by the `tag` of `/api/me`. A viewer with an index of its own (`books/<id>/site/book.js`) uses the same `/reader/reader.js`. After any change `node engine/test/book.mjs http://localhost:8788 <state>` and `node engine/test/shelf.mjs http://localhost:8788 <state> <small PDF with contents>` (`engine/tools/guide/sample.py` makes one). `node engine/test/textbook.mjs [folder for pictures]` takes made-up books (`sample-book.mjs`) from the PDF to "답 보기"; `node engine/test/tools.mjs` tries `print` and, where TeX is, `latex`; `bash engine/test/recordings.sh` the transcripts. No textbook PDF is ever in this repository.

Problems beside a book with an index (`reader.js`, `area`, `cut`): the index holds only the page and height of each problem. The problem itself is cut out of the reader's own PDF when it is opened, from its number to the next one, with its text layer; nothing of the book is stored on the site. The same heights place the "답 보기" buttons on the pages: on a computer the button puts that answer alone beside the page (`beside`, `#peek`) and leaves the tabs as they were, on a phone it opens the problem in "문제와 답". In `book.js`: `cut` is the width of the text, one pair, or two where left and right pages differ; a problem with `wide` is cut as wide as `crop` because a figure stands out, one with `end` stops there; `bare` is a book without a table of glyphs: formulas are not copied as LaTeX, and a picked passage goes to the translator with a picture of its lines (`photo`), because its formulas cannot be read as text (`tr` names the book that holds the translator); `wait` is what a problem without an answer says.

Cloudflare bundles `functions/` with an old esbuild: no import attributes. A live D1 keeps its tables: a new fact gets a new table in `TABLES` (`engine/server/auth.js`), never a new column.

Look: every course is a cloth-bound book, its name and drawing stamped on the cover in foil. Its colour (`data-hue`, `HUES` in `config.mjs`) is the cloth, the colour of its links and of its homework, so that one sees at once to which course a line belongs. `cover()` in `home.mjs` lays name and drawing on the plain cloth of `theme/covers/`; a `cover.webp` in the course folder, rendered as a whole by `tools/cover/cover.mjs` (optional, needs Blender's Python module), goes before it. The shadow belongs to the picture, so `.cover` is the book and the picture is wider. Around that: white paper, black ink, Pretendard, no boxes, shadows or badges; lines only where a list or table needs them. Beside each course stand its notes, books and homework, always in this order. Both colour schemes come from the variables, so never write a colour elsewhere.

Before publishing a change: lecture, course and first page at 1280 and 390 px, light and dark, with a long formula, an open solution and the contents open; `NOTES_ROOT=<folder>` builds another content folder for tests. Own icons or link picture: same file names in `assets/`.

Icons and link preview: `engine/tools/art/icon.svg` (app, Home Screen), `theme/favicon.svg` (tab: heavier lines, light and dark), `art/og.html` (link picture); after a change `node engine/tools/art.mjs`. KakaoTalk may show only the middle square of the link picture, so the title and one drawing fit in there. The preview is the same for every address: it must not tell a stranger which courses there are. The site opens as an app of its own (`display: standalone`); a viewer without a link to "/" gets a way home there (`HOME` in `build.mjs`).
