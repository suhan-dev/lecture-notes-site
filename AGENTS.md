# Lecture notes site

One person's lecture notes, by term and course: Markdown in, static pages for computer and phone out. Cloudflare Pages publishes every push to `main`. Reply in the person's language: short, result first.

Read only the file of your task, then work. Each fact stands in one place; do not look for more.

| Task | Read |
|---|---|
| Any work on a course | first `courses/<term>/FOR-LLM.md` and `courses/<term>/<id>/FOR-LLM.md`, where they exist: who, when, what is done, what is next |
| No course yet in `site.json`, or somebody wants a site like this one | `FOR-LLM.md` |
| Write, extend or correct a lecture ("강의노트 올려줘", "업데이트해") | `guide/notes.md`; `guide/figures.md` once you draw |
| Material that is handwriting, photos, a zip; a recording | `guide/material.md`; `guide/recordings.md` |
| Problem sets with solutions | `guide/notes.md`, `guide/problems.md` |
| Textbook of a course; worked answers beside its problems ("교재 답 만들어 줘") | `guide/textbook.md` |
| Mock exam, cheat sheet, old exams, questions before an exam | `guide/exam.md` |
| Notes as a typeset LaTeX PDF | `guide/latex.md` |
| Add a term or course, rename, hide, put up a PDF or a book | `guide/course.md` |
| Fetch material from eTL (Canvas) | `guide/etl.md` |
| Homework run: new homework from eTL and its answers, daily or when asked ("과제 확인해 줘") | `guide/homework.md`; `guide/notes.md` once you write an answer |
| The question window: API keys, models, cost, sharing a key with a guest | `guide/ask.md` |
| Switch a part of the site on or off, "can it also …" | `npm run features` |
| First set-up, sign-in, site does not change, newer version of this template | `guide/setup.md` |
| Change how the site looks or works | `guide/engine.md` |

```
site.json                      name, address, terms, course order
courses/<term>/<id>/           term 2027-1, S, 2, W; id a-z 0-9 -
  course.json  notation.md  figure.svg  FOR-LLM.md (state of the course, not on the site)
  notes/01.ko.md 01.en.md …    one file a lecture and language; notes/figures/
  homework/01.json 01.ko.md …  from eTL, and the answer; only the owner sees it
  problems/01.ko.md …          exam/ (mock exams, cheat sheets)   latex/
  pdf/ (a PDF and its own source beside it)   sources/ (material, stays on this computer)
books/<id>/                    books only the owner sees: index.json and answers/01.ko.md … of a textbook, or PDFs
```

| Command | Does |
|---|---|
| `npm run outline -- <term>/<id>` | titles, sections, labels, symbols: read this instead of the lectures |
| `npm run new -- lecture <term>/<id> <date>` | next file(s) in the right form |
| `npm run draw -- <figure.mjs>` | figure script → svg |
| `npm run crop -- <pdf> <page> [box] [out]` | a figure of your own PDF, cut out as it is (`guide/figures.md`) |
| `npm run book` | textbooks: what has answers, what comes next |
| `npm run print -- <file.md> [--sheet]` | a PDF to print: mock exam, cheat sheet |
| `npm run latex -- <term>/<id>` | LaTeX notes → PDF on the site |
| `npm run features` | the parts of the site: on, off, not asked about yet |
| `npm run hw` | homework on eTL: what is new and what needs an answer |
| `npm run check` | every rule a program can test; each line says where and how to fix it |
| `npm run ship -- "<id>: <change>"` | check, build, commit, push, wait until the site shows it |

Always:
- The form is fixed, so that every lecture looks the same whoever writes it. Add no blocks, HTML, colours or styles of your own. `npm run check` must print `ok`.
- Edit content only (`courses/`, `books/`, `site.json`). Leave `engine/`, `functions/` and `guide/` alone unless the person asks for a change of the site itself.
- Never commit course material (handouts, slides, textbook pages, exams), recordings, other people's names or marks, tokens. A figure may be cut out of your own PDF (`npm run crop`), never out of theirs. `sources/`, `homework/files/` and `.env` are ignored by git; keep it so.
- Published lecture numbers and addresses stay. Correct in place; add new sections at the end of a lecture.
- Finish: publish, then report. Ask first only before deleting something or when two readings lead to different work.

Do not open (large or generated): `node_modules/`, `dist/`, `package-lock.json`, `engine/theme/fonts/`, `engine/theme/pdf.html`, `*.svg`, `courses/*/*/site/`, `courses/*/*/pdf/`, `books/*/site/`, other lectures.
