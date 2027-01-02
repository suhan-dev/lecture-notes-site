# Homework run

eTL homework on the site, with answers prepared by you. The same steps for a scheduled task and for "과제 확인해 줘". The pages are the owner's alone (`/me/`), so the site needs sign-in (`guide/setup.md`, step 6). Token: `guide/etl.md`.

## The run

1. `git pull -q`; `npm ci` if `node_modules/` is missing. `npm run hw` reads eTL for the courses of the current term (`-- <term>/<id> …` for others) and prints what is new. **`nothing new`: stop here, no report.**
2. Otherwise, line by line:

| Line | Do |
|---|---|
| `ANSWER 2027-1/qm1/3 …: <sheet>` | write the answer, below |
| `CORRECT THE ANSWER …` | the sheet changed under a finished answer: compare, correct, set `for:` to the new `hash` of the json |
| `new`, `deadline`, `handed in`, `problems were changed`, `no longer on eTL` | nothing: it is in the json and on the page already |
| `notice 123 …`, `file 456 …` | read it. Homework that is no assignment on eTL: `npm run hw -- add <term>/<id> notice 123 [2027-03-20T23:59]`. A new deadline or a correction: write it into the json (`due`, `log`: `{ "at": "2027-03-14", "note": "…" }`) |
| `course 789 … not on the site` | a course the person takes: `guide/course.md`, `"etl": 789`. Not a course with notes: its number into `"etl_skip": [789]` of `site.json` |

3. `npm run ship -- "<id>: homework <n>"`. Also when only a json changed.
4. Report, 1 line a homework: course, name, deadline, places to check. No problems, no answers.

## What gets no answer

- Exams, quizzes, take-home exams: never, also not when asked in a hurry. Reports, essays, reflections: shown only. What is handed in or past its deadline: not any more. `hw` sees to all this by the name; if it is wrong, correct `"answer"` or `"exam"` in the json.
- A rule about AI on the sheet, the instructions or the syllabus: copy the sentence word for word into `"ai"` of the json, the page shows it above the answers. If it forbids AI help, set `"answer": false` as well and say so in the report.
- Nothing is ever written to eTL: no submission, comment or mark. The person hands in their own work.

## Write the answer

1. Read the sheet whole, as images if it has drawings: `courses/<term>/<id>/homework/files/<nn>/`. Then `npm run outline -- <term>/<id>` and the lectures the problems rest on.
2. Solve everything before you write. Check every formula and number a second way, with a program; a proof with a limit or an example.
3. `npm run hw -- start <term>/<id>/<n>` makes `homework/<nn>.<lang>.md`. Form of `guide/notes.md` (formulas, two editions, Korean), but no `##`, only these blocks:

```
---
title: 기본 관계식과 열기관
for: 6d67559fa1
---

1–3 sentences: what the set is about and what it uses.

::: problem 초상대론적 이상기체 {#prob:2}
The sheet's own words, whole, in its language, the same in both editions. Points and part letters as printed, formulas in TeX.

![Caption.](figures/01-otto.png)
:::

::: translation
Only in the edition whose language is not the sheet's. The whole problem.
:::

::: solution a
**풀이 방향.** The idea, 1–2 sentences.

Every step with its reason, lecture formulas as \eqref{2:eq:motion}.

**답.** The result, with unit.

**결과의 뜻.** Only in the last part of a problem: limits, size, what it says.
:::
```

- One `problem` for each problem, in the order and with the count of the sheet; `solution a`, `solution b` for its parts, `solution` alone if it has none. Each part opens by itself, so none may give away a later one.
- English edition: `**Approach.**`, `**Answer.**`, `**Meaning.**`.
- Unsure, or the sheet can be read two ways: `**확인할 곳.**` / `**To check.**` in that solution, with the reason. The page and the lists show it.
- A drawing of a problem: cut out of the sheet unchanged, `homework/figures/<nn>-name.png` (`pdftoppm -r 220 -x -y -W -H`). Your own drawings: `guide/figures.md`, also with `<nn>-` first.
- Symbols of the sheet; where the lecture differs, say so once.

## Files

`homework/<nn>.json` is written by `hw` (times are Korean time), `seen.json` remembers the notices. `homework/mine/<nn>-<k>.<ext>` is what the person handed in, fetched from their own submission as it is and committed; the page shows a PDF in place and offers the rest as a download. For a file no browser shows (docx, ipynb) put a PDF or HTML copy beside it and its name into `"view"` of the entry in `"mine"`. Never change the file itself, never put marks or a teacher's comments there. The sheets in `homework/files/` are the teacher's: ignored by git, the page links to eTL. In the public template there is no homework at all.
