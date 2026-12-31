# Write a lecture

## Steps

1. `npm run outline -- <term>/<id>`. It shows what exists, so you know the next number, the labels to refer to and the symbols in use. Without further words, "update" means: the newest material that is not in the notes yet, in every language of `course.json`.
2. Read this lecture's material whole, and nothing else. It is attached or in `sources/`. Handwriting and slides with drawings: look at the pages as images. Typed slides: `pdftotext -layout`, and images only of pages with drawings. Recording or transcript: for what the paper leaves out.
3. `npm run new -- lecture <term>/<id> <YYYY-MM-DD>` with the day of the class. If no source gives the day, ask.
4. Write the first language, then the other as the same document.
5. Draw (`guide/figures.md`), add new symbols to `notation.md`.
6. `npm run check` until `ok`. Then read your text once more against the material: every formula, sign, factor and number. Recompute; do not trust the source.
7. `npm run preview` serves the site at http://localhost:4173. If you can take pictures, look at the lecture at 1280 and 390 px width.
8. `npm run ship -- "<id>: lecture <n>"`.
9. Report: address, sections added, what you corrected in the source (where, what it had, what the notes say), what is uncertain.

## What goes in

- What the class covered, up to where it stopped. Slides often go further; the notes do not.
- Order of trust: class (board, recording), then the posted notes, then the textbook, which only verifies.
- The notes stand on their own: every symbol defined at first use, every step shown or one line away. No "the professor said", no "see slide 12".
- Errors of the source are corrected in silence and listed in the report.
- What you add beyond the class (a check, a limit, a missing step longer than a line) goes in a `remark`.
- Do not repeat earlier lectures: refer to them.
- Your own sentences and drawings. Never copy a textbook's text, figure or problem wording.

## The file

Finished models, the measure for tone and density: `guide/example/01.ko.md`, `01.en.md`. Open the one of your language.

```
---
title: 감쇠 진동
date: 2027-03-02
---

One paragraph, 2–4 sentences: the question of the lecture and what it arrives at.

## Section
### Subsection (only when a section has two or more parts)

## 요약
- 3–7 points, one sentence each, results rather than topics
```

| Part | Exact form |
|---|---|
| Title | what the lecture is about, 2–6 words, no number, no full stop. English in sentence case |
| `##` | one idea each, 2–6 a lecture, short noun phrase. Last one `## 요약` / `## Summary` |
| Numbers | never typed. Sections 3.1, 3.1.1, formulas (3.1), blocks 3.1 and figures 3.1 are made by the site |
| Paragraph | 1–5 sentences on one line of the file, blank line between paragraphs |
| New term | bold once, where it is defined: `**감쇠율**(damping rate)` / `**damping rate**` |
| List | only for things that are really a list, not for reasoning |
| Table | Markdown table, at most 5 columns, short cells |
| Code | fence with language, at most 80 characters a line |

## Formulas (KaTeX)

- In a sentence `$x_0$`, no space inside the dollars. Fractions in a sentence as `a/b`.
- On its own line, `$$` alone on the lines before and after. The sentence goes on around it, so no colon before and no lone formula between two full sentences.
- `\label{eq:key}` inside `$$` only if something refers to it; that gives the number. One label a block.
- Several steps: `\begin{aligned} a &= b \\ &= c \end{aligned}`, one relation a line, at most 6 lines, then words. A phone shows about 35 printed characters; break longer lines at a relation or sign.
- Extra commands: `\ket{} \bra{} \braket{}{} \ev{} \mel{}{}{} \comm{}{} \acomm{}{} \tr \dd \dv{f}{x} \pdv{f}{x} \vb{} \vu{} \abs{} \norm{} \R \C`. Number with unit: `$3.0\times10^4\unit{N/m}$`. Unit alone: `$\mathrm{s^{-1}}$`.
- Words in formulas: `\text{…}`. Vectors `\vb{r}`, unit vectors `\vu{r}`, operators `\hat H`. The same symbol for the same thing through the course (`notation.md`); where the class differs, the class wins.

## Blocks

```
::: theorem 운동의 분류 {#thm:regimes}
Text, formulas, lists. No block inside a block, no heading.
:::
```

| Block | Title | Label | Use |
|---|---|---|---|
| `definition` | yes | `def:` | a term used later |
| `theorem` | yes | `thm:` | a result worth finding again; with its conditions |
| `proof` | no | no | directly after its theorem |
| `example` | yes | `ex:` | a worked case; the block holds the question |
| `solution` | no | no | directly after every example; opens on a click |
| `caution` | no | no | a mistake readers really make |
| `remark` | no | no | what the class did not give |

2–6 blocks a lecture. The argument itself is plain text, not blocks. A label is needed only if something refers to it.

## References

`\eqref{eq:motion}` prints (1.1), `\ref{thm:regimes}` prints 정리 1.2 / Theorem 1.2, `\ref{fig:regimes}` 그림 1.1. Do not type the word yourself. Another lecture of the course: `\eqref{2:eq:motion}`. Keys: lower case, digits, hyphens, by meaning (`eq:energy-levels`, not `eq:3`).

## Figures

A paragraph of its own, `![Caption.](figures/name.svg)`, after the paragraph that refers to it with `\ref{fig:name}`. Every figure is referred to. Caption: what is shown and with which values, 1–2 sentences. Both languages point to `figures/name.svg`; the English words come from `name.en.svg` by themselves.

## Two languages

One document in two languages: same sections, blocks, labels, formulas and figures in the same order. Only words differ, also inside `\text{}`. Write the second as good prose of that language, not word for word.

## Korean

- 평서체 (`-다`), short sentences, no 합니다/해요, no address to the reader ("알아보자").
- Korean term first, English in brackets once: `**고유값**(eigenvalue)`. Terms the class uses in English stay English.
- Formula and particle without a space: `$m$인`, `$x$를`. After `\eqref` and `\ref` the particle follows the last digit as read: (1.1)은, (1.2)는.
- A sentence may run through a formula: "… $m$으로 나누면 $$…$$ 이다."

## English

Plain textbook prose, present tense, "we" only where a person decides. Sentence case everywhere.

## Both

No filler ("it is important to note"), no praise, no rhetorical questions after the first paragraph, no em dashes, no emoji, no bold for emphasis.
