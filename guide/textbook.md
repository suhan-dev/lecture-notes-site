# Textbooks, and worked answers beside them

Two steps, and most people need only the first:

| | What it is | What you do |
|---|---|---|
| **Shelf** (`textbooks`) | every course has a place for its books; anybody opens a PDF of their own there, with contents, search, notes and the kept place | write the title into `course.json` (`guide/course.md`, "The textbooks of a course"). Nothing else |
| **Answers** (`answers`) | the owner's book gets a button "답 보기" at every problem; the worked answer opens beside the page, each part by itself | everything below. Only the owner sees it |

What the site holds of such a book: numbers, headings, pages and heights of the problems, and answers you wrote. Never the PDF, a page, a picture cut out of it, or its wording; the reader's own PDF shows those. The book is not typed out or translated here, not for the owner alone either.

## 1. The book and its problems

1. The PDF lies on the person's computer. It has to be theirs, and it has to have a text layer: a scan goes through text recognition first (`ocrmypdf in.pdf out.pdf`).
2. `npm run book -- new <id> "Goldstein 3판" <file.pdf> <term>/<course>`. The id of the book in `textbooks` of the course if it is there already: the owner is then sent to this viewer, everybody else to their own PDF. Complete `books/<id>/book.json`: `full` (authors, title, edition, year), `lang` (language of the book). The PDF is copied into `books/<id>/sources/`, which git ignores.
3. `npm run book -- scan <id>` finds chapters, sections and problems and prints the first and last number of each chapter. Compare with the book: last number right, nothing under `NOT FOUND`, number of chapters right.
4. `npm run book -- look <id> <chapter>` draws the pages with a strip at every problem. Look at each picture. Then correct `books/<id>/index.json` by hand, and look again:

| In `index.json` | |
|---|---|
| `form.shift` | PDF page minus printed page |
| `toc[]` | chapter: `n`, `en` and/or `ko` (title), `p` (PDF page), `secs`, `probs` |
| `secs[]` | `n`, `en`/`ko`, `p`, `y` (height on the page, 0 top, 1 bottom) |
| `probs[]` | `n` (begins with the chapter: `3.12`), `p`, `y`. Optional `end` (`{ "p": 71, "y": 0.4 }`, where its text stops), `wide` (a figure stands out of the text), `box` (two columns: `[[page, top, bottom, left, right], …]`) |

Chapters wrong, problems fine otherwise: correct `toc` by hand, then `scan <id> --keep` finds the problems again inside your chapters. `--again` starts over.

## 2. The answers

Chapter by chapter, as the class goes: about 20 problems a sitting. Ask the person which chapter and, for a long one, which problems. Say beforehand that this is the part that uses the most tokens.

1. `npm run book -- start <id> <chapter>` makes `books/<id>/answers/03.ko.md` (and `.en.md` with two languages), one form for every problem without an answer. Delete the forms you do not fill.
2. `npm run book -- text <id> 3.1 3.2 …` prints the text of these problems and a picture of each. Formulas in the text are often broken: **read the picture**.
3. Solve first, write afterwards. Check every formula and number a second way, with a program where there is a number; a proof with a limit or a special case.
4. Write:

```
---
title: 진동
---

::: problem 감쇠 진동의 에너지 {#prob:3.12}
What is given and what is asked, in your own words, 1–3 sentences.
:::

::: solution a
Every step with its reason.

**답.** The result, with unit.
:::

::: solution b
…
:::

::: remark
Optional, once, after the last part: the meaning, a limit, a mistake in the book and how you read it.
:::
```

- Form of formulas, Korean and English: `guide/notes.md`. English edition: `**Answer.**`.
- `solution a`, `solution b` for the parts of the book, `solution` alone if it has none. Each opens by itself: none gives away a later one.
- Title of a problem: what it is about, 2–6 words, yours. Not the first words of the book.
- Formulas of the book: by its number in words, "식 (3.45)", never copied with the sentence around it. Labels (`\label`, `\eqref`) reach inside one file only.
- Drawings: `guide/figures.md`, in `books/<id>/answers/figures/`. Never the book's figure.
- Two readings possible, or a misprint: say so in the remark and solve the sensible one.
5. `npm run book -- check <id> <chapter>` (gaps, order, and nine words in a row that stand in the book: say them in your own way), `npm run check`, `npm run preview`.
6. `npm run ship -- "<id>: answers 3.1–3.20"`. `npm run book` shows what is still without an answer.
7. Report: chapter, how many, which ones to check and why. No answers in the chat.

## When something looks wrong

| Seen | Do |
|---|---|
| "다른 파일 같습니다" on opening | another edition or printing: the index fits one PDF. `scan --again` with the file the person reads |
| a problem is cut off or runs into the next | `end`, `wide` or `y` of that problem |
| buttons sit beside the text | `form.cut`: left and right edge of the text, parts of the width; two pairs when even and odd pages differ |
| the phone asks for the PDF again | feature `sync` keeps it in the owner's account: `npm run features -- sync=on` |
