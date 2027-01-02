// npm run features                         every part of the site a person can have or leave out: what is chosen, what is still to be asked
// npm run features -- textbooks=on ask=off …    write the answers down (site.json); the next build follows them
// The first conversation (FOR-LLM.md) asks about them one by one. What is "not asked" works as if it were at its default.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT, readJson } from "./config.mjs";

/* id, default, what it stands on, the question as it is put to the person, what it takes, what to do after a yes */
export const FEATURES = [
  { id: "signin", on: true, ko: "누가 볼 수 있게 할까요? 나와 내가 초대한 사람만 보게 할 수도 있고(학교 Google 계정으로 로그인), 주소를 아는 누구나 보게 할 수도 있습니다.", en: "Who may read the site: only you and the people you invite (they sign in with Google), or anybody who has the address?",
    takes: "free; about 10 minutes once in Google Cloud and Cloudflare. Off: the notes are open to everybody, and answers, homework, sync and ask cannot be used", then: "guide/setup.md, step 6" },
  { id: "english", on: false, ko: "강의노트를 한국어와 영어 두 판으로 만들까요?", en: "Should every lecture be written in Korean and in English?", takes: "about twice the writing for every lecture; can be added later", then: "new courses get both languages by themselves; a course that is there already: \"languages\": [\"ko\", \"en\"] in its course.json, then the English edition of its lectures (guide/notes.md)" },
  { id: "latex", on: false, ko: "강의노트를 책처럼 조판한 PDF(LaTeX)로 만들까요? 보통은 휴대폰에서도 잘 읽히는 웹 페이지를 권합니다. 웹 페이지도 인쇄할 수 있습니다.", en: "Should the notes be one typeset PDF (LaTeX)? Web pages are what I recommend: they read well on a phone, and print too.",
    takes: "TeX on your computer, 1–6 GB", then: "guide/latex.md" },
  { id: "textbooks", on: true, ko: "교재 PDF를 이 사이트에서 읽을까요? 과목마다 교재 칸이 생기고, 차례, 찾기, 메모, 읽던 자리가 함께 됩니다.", en: "Do you want to read your textbook PDFs here, with contents, search, notes and your place kept?",
    takes: "nothing. The PDF stays in the browser of whoever opens it and is never uploaded", then: "ask for the title of the book of each course: guide/course.md, \"Textbooks\"" },
  { id: "answers", on: true, needs: ["textbooks", "signin"], ko: "교재의 연습문제 옆에 \"답 보기\"를 넣을까요? 제가 문제 위치를 찾고 풀이를 써 두면, 누를 때 그 답이 교재 옆에 나옵니다. 나만 볼 수 있습니다.", en: "Do you want worked answers to the exercises of your textbook, opened beside the page? Only you can see them.",
    takes: "needs the PDF. Writing the answers takes the most tokens of all: do it chapter by chapter, as the class goes", then: "guide/textbook.md" },
  { id: "sync", on: false, needs: ["textbooks", "signin"], ko: "내 교재 PDF를 내 계정에도 저장해서 휴대폰과 컴퓨터에서 바로 열까요? 나만 볼 수 있습니다.", en: "Should your own PDFs also be kept in your account, so that every device of yours opens them at once?", takes: "free, 300 MB for all books together, in your own Cloudflare database", then: "nothing more; it starts with the next deployment" },
  { id: "homework", on: true, needs: ["signin"], ko: "학교 LMS(Canvas, 서울대 eTL)의 과제와 마감을 보여 줄까요? 원하면 답도 미리 준비합니다. 제출은 하지 않습니다.", en: "Should homework and deadlines from your LMS (Canvas) be shown, and answers prepared if you like? Nothing is ever handed in.",
    takes: "an access token of the LMS, kept on your computer; a daily run uses your own Claude or Codex subscription", then: "guide/etl.md, then guide/homework.md" },
  { id: "ask", on: true, needs: ["signin"], ko: "노트를 읽다가 바로 묻는 질문 창을 둘까요?", en: "Do you want a window beside the notes where you can ask about what you are reading?", takes: "an API key, paid by use and apart from a Claude or ChatGPT subscription; a limit can be set", then: "guide/ask.md" },
];
/** is a part on? */
export function on(site, id) {
  if (id === "signin") return site.access !== "open";
  if (id === "english") return (site.languages || []).includes("en");
  const f = FEATURES.find((x) => x.id === id), own = site.features?.[id] ?? f.on;
  return own && (f.needs || []).every((n) => on(site, n));
}
const asked = (site, id) => site.features && id in site.features;

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const file = path.join(ROOT, "site.json"), site = readJson(file), args = process.argv.slice(2);
  for (const a of args) {
    const m = /^([a-z]+)=(on|off)$/.exec(a), f = m && FEATURES.find((x) => x.id === m[1]);
    if (!f) { console.log(`${a}? → ${FEATURES.map((x) => x.id).join(", ")}, each =on or =off`); process.exit(1); }
    (site.features ||= {})[f.id] = m[2] === "on";
    if (f.id === "signin") site.access = m[2] === "on" ? "invite" : "open";
    if (f.id === "english") site.languages = m[2] === "on" ? ["ko", "en"] : ["ko"];
  }
  if (args.length) fs.writeFileSync(file, JSON.stringify(site, null, 2) + "\n");
  for (const f of FEATURES) console.log(`${asked(site, f.id) ? (site.features[f.id] ? (on(site, f.id) ? "on       " : "on, but  ") : "off      ") : "NOT ASKED"}  ${f.id}${site.features?.[f.id] && !on(site, f.id) ? `  needs ${f.needs.filter((n) => !on(site, n)).join(" and ")}` : ""}${asked(site, f.id) ? "" : `\n    ask:   ${f.ko}\n           ${f.en}\n    takes: ${f.takes}${f.needs ? `; only with ${f.needs.join(", ")}` : ""}\n    yes:   ${f.then}`}`);
  const open = FEATURES.filter((f) => !asked(site, f.id));
  console.log(open.length ? `${open.length} to ask, one at a time, in this order. Then: npm run features -- ${open[0].id}=on|off …` : "everything is chosen");
}
