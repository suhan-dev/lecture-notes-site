# Before an exam

Ask for the date, the range and the newest real exam of this teacher. Everything aims at that one, not at the easiest old one.

| Wanted | Where and how |
|---|---|
| Practice problems with solutions | `problems/`, on the site, solutions closed: `guide/problems.md` |
| Mock exam | `courses/<term>/<id>/exam/mock-1.ko.md`, blocks `problem` and `solution` as in `guide/problems.md`, points in the text. `npm run print -- <file>` writes the sheet and the sheet with solutions as PDF |
| Cheat sheet | `courses/<term>/<id>/exam/sheet.ko.md`, `npm run print -- <file> --sheet` |
| Summary of derivations | a page like a lecture: `npm run new -- problems`, one `##` a derivation; or `npm run print` for paper |
| Solutions of old exams and of the exam just written | `sources/exams/<year>.ko.md` and `npm run print`. They contain the teacher's problems, so they stay on this computer: not in git, not on the site |
| Exam hall rules about sheets | ask; a sheet is often one page A4, sometimes by hand |

`npm run print` needs Chrome or Edge, nothing else. Front matter: `title`, `sub` (course, minutes, points), `foot`, `size`. To put a PDF of your own onto the site: `guide/course.md`, "A PDF document" (write the `.md` into `pdf/` itself, then its source is beside it).

## Level

1. Write the solution of the newest real exam first. Sort its parts: **standard** (asked as in the notes) and **hard** (a step the notes never show). Typical: 70 to 30.
2. The hard ones are mostly one of three: an unknown system given only by one relation; "to leading order in …", a series that has to be inverted; the textbook case without the symmetry its shortcut needs. Every mock exam has one of each kind that fits the course.
3. Standard derivations first and without a gap: a missing step there costs as much as a hard part.
4. Same form as the teacher's: number of problems, points, minutes, kind of first problem. A table in `exam/README.md` says which topic each mock exam used, so that the next one takes others.

## Solutions

- First the setting: what is given, what is held fixed, what is varied, what is asked. Then every step; every derivative with what is held fixed. Last the result with unit and one test (limit, sign, special case).
- Minimum or maximum: both the first and the second order.
- Solve yourself, then compare with an official solution. Where they differ, find out who is right and say so.
- Numbers by a program.

## Cheat sheet

- Every `##` is a box. `## §2.1 감쇠 진동` carries the section of the notes and the colour of that lecture; a box without `§` is for traps ("헷갈리는 것": signs, two meanings of a letter, conventions).
- In a box: the formula on its own line between `$$`, then 1–4 short points. For a derivation first the line `> **설정** … **고정** … **바꿈** … **극값** …`.
- The output says how full the columns are. Full is 90–98 %. "runs over": split that box. "wider than the column": `aligned`. Lower `size` only down to 6.5.
- What the notes do not have is marked `[노트 밖]`.

## Questions while studying

Answer the question as it stands first, in two or three sentences; what a symbol means before why. Finish every derivation. Say whose sign, what is held fixed. If the person's reasoning is right, say so and add only what is missing. After the second "모르겠어" on one thing: stop patching, explain it once from the start with a small table. Real exams running now, and take-home exams: no help.
