# How it works

Node, no framework. `npm run build` = check + `engine/build.mjs` → `dist/`.

| File | |
|---|---|
| `engine/config.mjs` | reads `site.json` and course folders |
| `engine/md.mjs` | Markdown + KaTeX → html; blocks, numbers, references, `MACROS`, `BLOCKS` |
| `engine/check.mjs` | the rules; a new rule goes here and in one guide |
| `engine/build.mjs` | first page, course pages, lectures, PDF viewer settings; words of the interface in `T` |
| `engine/lms.mjs`, `etl.mjs`, `hw.mjs` | reading eTL; material; homework → `homework/*.json` |
| `engine/hw-page.mjs`, `theme/hw.js`, `hw.css` | homework pages, lists and the owner's first page, all under `/me/` |
| `engine/draw.mjs`, `classes.mjs` | figure API |
| `functions/_middleware.js` | the door: sign-in, guests, `/me/` for the owner alone |
| `functions/api/`, `engine/server/` | settings page calls; Google token, sessions, guest list in D1 |
| `engine/server/ai.js`, `functions/api/ai\|ask\|chats.js` | question window: models and prices, keys, limits, what is sent |
| `engine/theme/ask.js`, `ask.css` | the window itself; reads the lecture's `text.json` (`sourceText` in `md.mjs`) |
| `engine/theme/style.css` | colours (`:root`), figure classes, first page `.home` |
| `engine/theme/read.css`, `read.js` | course and lecture pages; contents, kept place, wide formulas, solutions: closed ones are only in a `<template>`, so they cannot be selected, found or copied |
| `engine/theme/pdf.html` | PDF viewer; `build.mjs` replaces its settings and nothing else |
| `engine/pdf.mjs`, `tex.mjs` | what a PDF holds (pages, bookmarks, lines and their places) and, where the source stands beside it, its text with the formulas as LaTeX |
| `engine/theme/pages.js` | lays that text over the pages of a viewer, so words can be picked and copied |
| `engine/theme/copy.js` | dragging over a lecture copies the formulas as LaTeX and leaves a closed solution behind |
| `engine/theme/keep.js` | the place where reading stopped, the language and the opened solutions, mirrored to the account (`functions/api/places.js`) |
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

`node engine/test/hw.mjs` tests the homework run against a made-up Canvas; run it after any change of `hw.mjs` or `lms.mjs`.

The question window: start `node engine/test/models.mjs 8799` (stands in for both providers, costs nothing), add to the server `--binding ANTHROPIC_API_KEY=sk-ant-owner-key-000000000000000000 --binding ANTHROPIC_BASE_URL=http://127.0.0.1:8799 --binding OPENAI_BASE_URL=http://127.0.0.1:8799`, then `node engine/test/ask.mjs http://localhost:8788 <state> http://127.0.0.1:8799`.

Cloudflare bundles `functions/` with an old esbuild: no import attributes. A live D1 keeps its tables: a new fact gets a new table in `TABLES` (`engine/server/auth.js`), never a new column.

Look: white paper, black ink, one blue (`--c`); Pretendard; no boxes, shadows, badges, numbers as ornament. Lines only where a list or table needs them. Both colour schemes come from the variables, so never write a colour elsewhere.

Before publishing a change: lecture, course and first page at 1280 and 390 px, light and dark, with a long formula, an open solution and the contents open; `NOTES_ROOT=<folder>` builds another content folder for tests. Own icons or link picture: same file names in `assets/`.

Icons and link preview: `engine/tools/art/icon.svg` (app, Home Screen), `theme/favicon.svg` (tab: heavier lines, light and dark), `art/og.html` (link picture); after a change `node engine/tools/art.mjs`. KakaoTalk may show only the middle square of the link picture, so the title and one drawing fit in there. The preview is the same for every address: it must not tell a stranger which courses there are. The site opens as an app of its own (`display: standalone`); a viewer without a link to "/" gets a way home there (`HOME` in `build.mjs`).
