# Problem sets

Same form as a lecture (`guide/notes.md`) in `problems/`: `npm run new -- problems <term>/<id>`. Differences:

- No date, no `요약`. Title: what the set covers. First paragraph: 1–3 sentences on what it uses.
- One `##` a topic. Under it `::: problem Title {#prob:key}` and directly after it `::: solution`.
- The problem is complete in itself: all data with units, what is asked. Parts as a numbered list; the solution answers with the same list.
- Your own wording and numbers. Never homework (that is `guide/homework.md`) nor exams.
- Solution: the idea in one sentence, then every step, then the answer as the last sentence with unit and sensible digits. Refer to the lecture results used by name of topic (labels do not reach from `problems/` to `notes/`).
- Solve it a second way or test a limit before you publish; compute numbers with a program.

`npm run ship -- "<id>: problems <n>"`.
