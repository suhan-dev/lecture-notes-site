// npm run ship -- "qm1: lecture 3"    check → build → commit → push → wait until the site shows this commit
import "./net.mjs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { ROOT, ENGINE, loadSite } from "./config.mjs";

const message = process.argv[2];
if (!message) { console.log('npm run ship -- "<course id>: <what changed>"'); process.exit(1); }
const run = (cmd, args, quiet) => execFileSync(cmd, args, { cwd: ROOT, stdio: quiet ? ["ignore", "pipe", "inherit"] : "inherit" })?.toString().trim();
try {
  run(process.execPath, [path.join(ENGINE, "check.mjs")]);
  run(process.execPath, [path.join(ENGINE, "build.mjs")]);
  run("git", ["add", "-A"]);
  if (run("git", ["status", "--porcelain"], true)) run("git", ["commit", "-q", "-m", message]);
  run("git", ["pull", "-q", "--rebase"]);
  run("git", ["push", "-q"]);
} catch { process.exit(1); } // the step that failed has said why
const commit = run("git", ["rev-parse", "HEAD"], true), { origin } = loadSite();
process.stdout.write(`pushed ${commit.slice(0, 7)}, waiting for ${origin} `);
for (let i = 0; i < 40; i++) {
  await new Promise((r) => setTimeout(r, 6000));
  try {
    const live = await (await fetch(`${origin}/build.json?${Date.now()}`)).json();
    if (live.commit === commit) { console.log("live"); process.exit(0); }
  } catch { /* not there yet */ }
  process.stdout.write(".");
}
console.log(`\nnot live after 4 minutes → guide/setup.md, "When the site does not change"`);
process.exit(1);
