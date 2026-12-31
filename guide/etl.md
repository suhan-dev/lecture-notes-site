# eTL (myetl.snu.ac.kr, Canvas)

`npm run etl` lists the courses of the last terms with their numbers. `npm run etl -- <term>/<id> <number>` downloads what is new into `sources/etl/`: files, `notices.md`, `assignments.md`; it prints only what changed. The number is remembered, so later `npm run etl -- <term>/<id>`. Read only the new files it names.

Homework goes its own way: `guide/homework.md`.

It only reads. Never submit, post or mark anything on eTL. What it fetches belongs to the teacher: `sources/` is not committed, not published, not sent anywhere.

Token: the person makes it on eTL under 계정 > 설정 > 새 액세스 토큰 and writes `ETL_TOKEN=…` into the file `.env` in this folder themselves. Do not ask for it in the chat and do not print `.env`. "refused the token": it has expired, make a new one.

"the Files tab is closed": the teacher shares files elsewhere (weekly lessons, notices). Ask the person to save them into `courses/<term>/<id>/sources/`. Other school with Canvas: `"lms": "https://…"` in `site.json`.
