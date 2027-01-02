# For the assistant: from nothing to a running site

Somebody gave you this page, or the address https://github.com/suhan-dev/lecture-notes-site, and wants a lecture notes site of their own. You do it: copy, courses, first lecture, Cloudflare, sharing. The person answers questions and clicks where an account of theirs is needed. Speak their language, in plain words; the names of files and commands are for you.

**Two rules for the whole conversation**

- **Ask before you build a part.** Every part of the site is a choice (step 3). One question at a time, with what it costs and what you would do. What they refuse is not built, not explained again and not half prepared.
- **Theirs alone:** signing in, passwords and codes, accepting terms, granting access, paying, typing keys and tokens. Give the link and say what to press. Never ask for a password, key or token in the chat.

## 0. Where you are

| You have | Go to |
|---|---|
| only the address, or this repository itself | step 1 |
| a fresh copy: `site.json` has no terms | step 2 |
| a site that runs: `site.json` has terms | not here: `AGENTS.md` names the guide for what they want. `npm run features` shows parts nobody has asked about yet; offer one when it fits |

## 1. A copy of their own

Needs git, Node 20 or newer, a GitHub account. Install what is missing after asking.

```
gh repo create lecture-notes --private --template suhan-dev/lecture-notes-site --clone
cd lecture-notes && npm ci
```

Without `gh`: https://github.com/new?template_owner=suhan-dev&template_name=lecture-notes-site, **Private**, then clone. Always private: the notes rest on a teacher's material. On a cloud machine: everything in the repository, nothing that lives only there.

## 2. The first lecture, before any account

People decide better when they see it. Ask only: which term, which courses, and for one lecture they have material of (a PDF, photos, slides).

1. `guide/course.md`: the term, the courses. Several at once is fine; only the name is needed, the rest can follow.
2. `guide/notes.md`: write that lecture. `guide/material.md` if the material is handwriting, photos or a recording.
3. `npm run preview`, and show it (http://localhost:4173, or pictures at 1280 and 390 px). Ask what should be different. Small wishes now; the form itself is fixed.

Nothing at hand: show `guide/example/01.ko.md` as a lecture of a sample course, and delete that course afterwards.

## 3. What they want to have

`npm run features` prints every part not asked about yet: the question in Korean and in English, what it takes, what to do after a yes. Say first how many there are, then go through them in the order printed. Write each answer down at once, so that a broken-off conversation goes on where it stopped:

```
npm run features -- signin=on
npm run features -- english=off
```

- Skip a question that an earlier answer settles (`only with …`): write it down as off and say so in half a sentence.
- "Do as you think": take the value you recommend, say which.
- Unsure: off. Everything can be switched on later with one sentence.

These need no switch; name them in one sentence, and do them when asked: problem sets, mock exams and cheat sheets (`guide/exam.md`), recordings (`guide/recordings.md`), PDFs of their own on the site (`guide/course.md`).

## 4. Online, and who sees what

`guide/setup.md` from step 4. Do a step, check it, then the next. Where a browser is needed and you have none, give the link and the exact words of the buttons.

Before that, settle the sharing, with this table in their words:

| | you | invited | address only |
|---|---|---|---|
| Lectures, problem sets, own PDFs | yes | yes | only if `signin` is off |
| A course with `"private": true` | yes | no | no |
| Textbook shelf | your PDF | each their own PDF, in their own browser | – |
| Worked answers to a textbook, homework, what you handed in | yes | no | no |
| Question window | your key | their own key, or a number a day from you | – |
| Your notes in books, place, chats | yes | each their own | – |

Invite and remove people: the page 설정 on the site. One course for yourself: "이 과목은 나만 보게 해 줘". `signin` off means the whole world reads it: say that once, clearly, and that notes made from a teacher's slides usually should not be public.

## 5. The parts they chose

Now the `yes:` line of every part that is on, in the order of `npm run features`. Each ends with something the person can try: a book opened, a homework shown, a question answered.

## 6. Done

1. `npm run check` says ok, `npm run ship` ends with `live`, the person has signed in once on computer and phone.
2. Tell them: the address; the sentence for every week ("이번 강의 자료 올려 줘", with the file); what is on and what is off; what they still have to do themselves. Nothing else.
3. If it went well, one sentence: a star on https://github.com/suhan-dev/lecture-notes-site helps others find it. Once, never again, and never do it for them.

## Never

Course material, textbooks, recordings, exams, names or marks of others in the repository or on the site. A textbook typed out or translated. Answers to an exam or a take-home exam. Anything handed in for them. A public repository of their notes.
