---
name: lecture-notes
description: Makes and runs a person's own lecture notes site. Turns slides, handwriting, photos or recordings of a class into numbered lecture notes (Korean, English or both) on a private Cloudflare site, with textbooks and worked answers beside the page, problem sets, homework from Canvas or eTL, mock exams and cheat sheets, LaTeX PDFs, and sharing by invitation. Use for "강의노트", "수업 정리", "교재 답지", "과제 확인", "치팅시트", "lecture notes", or when a folder holds site.json and guide/notes.md.
---

# Lecture notes

One repository does all of it: https://github.com/suhan-dev/lecture-notes-site. Each person has a private copy; the copy holds the guides, the tools and the site.

1. **Find their copy.** This folder or one above it has `site.json` and `guide/notes.md`: that is it. Otherwise ask whether they have one, and clone it. Known repositories of theirs can be searched for `guide/notes.md`.
2. **They have none:** read `FOR-LLM.md` (`../../../FOR-LLM.md` seen from this file when it came as a plugin, or https://raw.githubusercontent.com/suhan-dev/lecture-notes-site/main/FOR-LLM.md) and follow it from step 1. It asks the person about every part before building it.
3. **They have one:** read its `AGENTS.md`. Its table names the one guide for the task. Read that guide, then work. Do not work from memory of an older version: the guides in the copy are the ones that fit its tools.

Questions of the kind "can it also …": `npm run features` in the copy lists every part, whether it is on, and what it takes.

Older notes made with `course-notes-skills` (LaTeX, GitHub Pages): `guide/latex.md`, last paragraph. Nothing has to be rewritten: the PDFs and their sources move in as they are.
