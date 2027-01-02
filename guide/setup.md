# First set-up

A new site with a new person: `FOR-LLM.md` leads the conversation and comes here for step 4 on.

Needs: a computer with Node 20 or newer and git, a GitHub account, a Cloudflare account (both free, no card). Do the steps yourself where you can; the person signs in, accepts terms and grants access.

1. Own copy: on the template's GitHub page "Use this template", **private**, any name. Clone it, `npm ci`.
2. `site.json`: `name` (title of the first page), `languages` (`["ko"]` or `["ko","en"]`; two cost twice the writing).
3. First course: `guide/course.md`. `npm run check`, commit, push.
4. https://dash.cloudflare.com, Workers & Pages, Create, Pages, Connect to Git. Grant access to this one repository only. Project name = address `<name>.pages.dev`. Production branch `main`, framework preset None, build command `npm run build`, output directory `dist`. Save and Deploy. The site is closed until step 6 is done: it only shows which values are missing.
5. Ask who may read:
   - **invited people only** (default, `"access": "invite"` in `site.json`): do step 6.
   - **everybody with the address** (`"access": "open"`): skip step 6. Then there is no settings page, no private course and no question window.
6. Sign-in with the school's Google account:
   1. Cloudflare, Storage & databases, D1, Create database, any name. Then the Pages project, Settings, Bindings, Add, D1: variable name `DB`, that database.
   2. https://console.cloud.google.com/auth/clients, new project, consent screen "External" with the site's name, Create client, Web application. Authorized redirect URI: `https://<name>.pages.dev/__auth/google`. No secret is needed. On the page Audience: Publish app.
   3. Pages project, Settings, Variables and Secrets, Production: `GOOGLE_CLIENT_ID` (ends in `.apps.googleusercontent.com`) and `OWNER_EMAIL` (the person's school mail, which they type themselves). Both of type Text.
   4. Settings, Builds, Branch control, Preview branch: **None**. Settings, Runtime, Fail open / closed: **Fail closed**, so that the door stays shut when the free daily requests run out.
   5. Deployments, newest one, Retry deployment. School other than SNU: `"domain"` in `site.json`.
7. Write the address into `site.json`, `origin`. `npm run ship -- "address"` must end with `live`. The person signs in once and invites others under 설정.
8. The parts they chose: `npm run features`, the line `yes:` of each.
9. Tell them the sentence to use from now on: "이번 강의 자료 올려줘" with the file.

Limits of the free plan: 25 MB a file, 20,000 files, 500 publications a month, 100,000 requests a day.

# When the site does not change

- `ship` stops at `check` or `build`: fix the line it names.
- Push refused: `git pull --rebase`, or sign in to GitHub again.
- Pushed but not live: Cloudflare, Workers & Pages, the project, Deployments, newest one, build log. "node" errors: `.nvmrc` must be in the repository.
- "Google로 로그인" ends in an error of Google (`redirect_uri_mismatch`): the redirect URI in step 6.2 differs from the address.
- "초대받은 계정이 아닙니다": the mail is not on the list, or `OWNER_EMAIL` has a typing mistake.
- Old page in one browser only: reload once.

# Newer version of the template

```
git fetch https://github.com/suhan-dev/lecture-notes-site main
git checkout FETCH_HEAD -- engine guide functions .claude/skills/lecture-notes .claude-plugin AGENTS.md CLAUDE.md FOR-LLM.md llms.txt README.md package.json package-lock.json .nvmrc .gitignore
npm ci && npm run features && npm run ship -- "template update"
```

`courses/`, `books/` and `site.json` stay. `NOT ASKED` in the output is a part that came with the new version: ask about it, as in `FOR-LLM.md`, step 3; until then it is at its default. If you changed `engine/` for this person, compare first.
