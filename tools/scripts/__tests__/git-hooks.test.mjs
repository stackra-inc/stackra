/**
 * Stackra file contract:
 * Purpose: hold the git-hook fixers of STA-3766 to their contract: the commit-msg fixer appends `Refs: STA-<n>` from
 *          the branch, repairs a wrongly cased `Refs:` line and a capitalised subject start, leaves acronyms and
 *          ignored commits alone, and names the traps it cannot repair (header length, `word:` body lines); the
 *          pre-push check refuses a non-Linear branch with the rename commands, maps changed files to members and
 *          lists the keys a locale catalogue lacks; lefthook wires both, and the branch rule matches linear.mjs.
 * Boundary: pure functions and stubbed file-system probes; no git, no network, no repository writes; node:test.
 * Runtime: node
 * Governing contract: ADR 0022 (tests live in tests folders); ADR 0065 (Linear gate); ADR 0182 (testing strategy).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { branchKey, fixMessage, fixSubjectCase } from "../git-hook-commit-msg.mjs";
import {
  BRANCH_RE,
  branchVerdict,
  catalogueKeys,
  memberOf,
  missingCatalogueKeys,
  parseUpdates,
} from "../git-hook-pre-push.mjs";
import { BRANCH_RE as LINEAR_BRANCH_RE } from "../linear.mjs";

const BRANCH = "figentra/sta-3766-git-hooks-fix-the-gate-traps-before-push";

test("branchKey: reads the key from Linear and delegate branch names only", () => {
  assert.equal(branchKey(BRANCH), "STA-3766");
  assert.equal(branchKey("refs/heads/delegate/sta-12-x"), "STA-12");
  assert.equal(branchKey("main"), null);
  assert.equal(branchKey("feat/rosta-12"), null);
  assert.equal(branchKey(null), null);
});

test("commit-msg: appends Refs from the branch to a header-only message", () => {
  const { message, fixes, problems } = fixMessage("feat(cli): add a thing\n", { branch: BRANCH });
  assert.equal(message, "feat(cli): add a thing\n\nRefs: STA-3766\n");
  assert.deepEqual(problems, []);
  assert.match(fixes[0], /Refs: STA-3766/);
});

test("commit-msg: puts Refs first in an existing trailer block, before Co-Authored-By", () => {
  const raw = "fix(ui): keep the label\n\nWhy it broke.\n\nCo-Authored-By: A <a@example.com>\n";
  const { message } = fixMessage(raw, { branch: BRANCH });
  assert.equal(
    message,
    "fix(ui): keep the label\n\nWhy it broke.\n\nRefs: STA-3766\nCo-Authored-By: A <a@example.com>\n",
  );
});

test("commit-msg: appends Refs as its own paragraph after a body, above git's comment lines", () => {
  const raw = "docs(adr): say why\n\nThe body.\n# Please enter the commit message\n#\n";
  const { message } = fixMessage(raw, { branch: BRANCH });
  assert.equal(
    message,
    "docs(adr): say why\n\nThe body.\n\nRefs: STA-3766\n# Please enter the commit message\n#\n",
  );
});

test("commit-msg: leaves the scissors section of git commit -v untouched", () => {
  const raw = "feat: x\n# ------------------------ >8 ------------------------\ndiff --git a b\n";
  const { message } = fixMessage(raw, { branch: BRANCH });
  assert.equal(
    message,
    "feat: x\n\nRefs: STA-3766\n# ------------------------ >8 ------------------------\ndiff --git a b\n",
  );
});

test("commit-msg: an existing Refs is kept, and a wrongly cased one is repaired, never duplicated", () => {
  const kept = fixMessage("feat: x\n\nRefs: STA-1\n", { branch: BRANCH });
  assert.equal(kept.message, "feat: x\n\nRefs: STA-1\n");
  assert.deepEqual(kept.fixes, []);
  const cased = fixMessage("feat: x\n\nrefs: sta-7\n", { branch: BRANCH });
  assert.equal(cased.message, "feat: x\n\nRefs: STA-7\n");
});

test("commit-msg: a keyed commit on a branch with no key is named as a problem", () => {
  const { message, problems } = fixMessage("feat: x\n", { branch: "my-branch" });
  assert.equal(message, "feat: x\n");
  assert.match(problems[0], /Refs: STA-<n>/);
  assert.deepEqual(fixMessage("docs: x\n", { branch: "my-branch" }).problems, []);
});

test("commit-msg: lower-cases a capitalised plain first word, not an acronym or a mixed-case name", () => {
  assert.deepEqual(fixSubjectCase("Add the API"), {
    subject: "add the API",
    fixed: true,
    problem: null,
  });
  assert.equal(fixSubjectCase("API keys rotate").fixed, false);
  assert.match(fixSubjectCase("API keys rotate").problem, /"API"/);
  assert.match(fixSubjectCase("GitHub app").problem, /"GitHub"/);
  assert.equal(fixSubjectCase("add it").problem, null);
  const { message } = fixMessage("feat(cli)!: Remove the flag\n\nRefs: STA-1\n", {
    branch: BRANCH,
  });
  assert.equal(message, "feat(cli)!: remove the flag\n\nRefs: STA-1\n");
});

test("commit-msg: names a header over 100 characters without shortening it", () => {
  const header = `feat(cli): ${"a".repeat(95)}`;
  const { message, problems } = fixMessage(`${header}\n\nRefs: STA-1\n`, { branch: BRANCH });
  assert.equal(message.split("\n")[0], header);
  assert.match(problems[0], /106 characters; commitlint allows 100/);
});

test("commit-msg: names a body word: line only when a line after it is over the footer limit", () => {
  const long = "x".repeat(110);
  const raw = `feat: x\n\nNote: this reads as a footer.\n${long}\n\nRefs: STA-1\nCo-Authored-By: A <a@b>\n`;
  const { problems } = fixMessage(raw, { branch: BRANCH });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /"Note:".*line 4 \(110 characters\)/s);
  // Short lines after it pass commitlint, so the fixer leaves the message alone.
  const short = "feat: x\n\nNote: short.\nMore body.\n\nRefs: STA-1\n";
  assert.deepEqual(fixMessage(short, { branch: BRANCH }).problems, []);
  // A long line before it stays body (a 120-character warning), not footer.
  const before = `feat: x\n\n${long}\nNote: short.\n\nRefs: STA-1\n`;
  assert.deepEqual(fixMessage(before, { branch: BRANCH }).problems, []);
});

test("commit-msg: merge, revert and autosquash messages are left alone", () => {
  for (const raw of ["Merge branch 'main'\n", 'Revert "feat: x"\n', "fixup! feat: x\n"]) {
    assert.deepEqual(fixMessage(raw, { branch: BRANCH }), {
      message: raw,
      fixes: [],
      problems: [],
    });
  }
});

test("pre-push: the branch rule is linear.mjs' rule", () => {
  assert.equal(BRANCH_RE.source, LINEAR_BRANCH_RE.source);
});

test("pre-push: parses git's update lines", () => {
  const [update] = parseUpdates(`refs/heads/a 1111 refs/heads/a 0000\n`);
  assert.deepEqual(update, {
    localRef: "refs/heads/a",
    localSha: "1111",
    remoteRef: "refs/heads/a",
    remoteSha: "0000",
  });
  assert.deepEqual(parseUpdates(""), []);
});

test("pre-push: refuses a non-Linear branch with the rename commands; exempt and non-branch refs pass", () => {
  assert.equal(branchVerdict(`refs/heads/${BRANCH}`).ok, true);
  assert.equal(branchVerdict("refs/heads/main").ok, true);
  assert.equal(branchVerdict("refs/heads/renovate/oxlint-1.x").ok, true);
  assert.equal(branchVerdict("refs/heads/changeset-release/main").ok, true);
  assert.equal(branchVerdict("refs/boxrun/wt/abc").ok, true);
  assert.equal(branchVerdict("refs/tags/v1.0.0").ok, true);
  const bad = branchVerdict("refs/heads/feat/STA-42-Fix-Login");
  assert.equal(bad.ok, false);
  assert.match(bad.why, /git branch -m "feat\/STA-42-Fix-Login" "figentra\/sta-42-fix-login"/);
  assert.match(branchVerdict("refs/heads/fix-it").why, /figentra\/sta-<n>-fix-it/);
  assert.equal(branchVerdict("refs/heads/fix-it", { choreLane: true }).ok, true);
});

test("pre-push: maps a changed file to the nearest member with a stackra.config.ts", () => {
  const configs = new Set([
    "/r/services/health/stackra.config.ts",
    "/r/packages/data/media/stackra.config.ts",
  ]);
  const exists = (path) => configs.has(path);
  assert.equal(memberOf("/r", "services/health/src/x.ts", exists), "services/health");
  assert.equal(
    memberOf("/r", "packages/data/media/src/node/a/b.ts", exists),
    "packages/data/media",
  );
  assert.equal(memberOf("/r", "README.md", exists), null);
  assert.equal(memberOf("/r", "tools/scripts/a.mjs", exists), null);
});

test("pre-push: flattens catalogue keys", () => {
  assert.deepEqual(catalogueKeys({ a: "x", b: { c: "y", d: ["z"] } }), ["a", "b.c", "b.d"]);
});

test("pre-push: lists the en keys another locale's copy lacks, for the catalogues a push changes", () => {
  const files = {
    "/r/pkg/assets/lang/en/api.json": JSON.stringify({ button: { press: "Press" }, card: "Card" }),
    "/r/pkg/assets/lang/ar/api.json": JSON.stringify({ button: { press: "اضغط" } }),
    "/r/pkg/assets/lang/fr/api.json": JSON.stringify({
      button: { press: "Appuyer" },
      card: "Carte",
    }),
  };
  const io = {
    read: (path) => files[path],
    exists: (path) => path in files,
    list: () => ["ar", "en", "fr", "de"],
  };
  assert.deepEqual(missingCatalogueKeys("/r", ["pkg/assets/lang/en/api.json"], io), [
    { file: "pkg/assets/lang/ar/api.json", missing: ["card"] },
  ]);
  // Touching only the Arabic copy checks the same catalogue; an unrelated file checks nothing.
  assert.equal(missingCatalogueKeys("/r", ["pkg/assets/lang/ar/api.json"], io).length, 1);
  assert.deepEqual(missingCatalogueKeys("/r", ["pkg/src/a.ts"], io), []);
});

test("lefthook: the fixer runs before commitlint, and pre-push runs the check with git's stdin", () => {
  const config = readFileSync(
    fileURLToPath(new URL("../../../lefthook.yml", import.meta.url)),
    "utf8",
  );
  const commitMsg = config.slice(config.indexOf("commit-msg:"));
  assert.ok(commitMsg.indexOf("git-hook-commit-msg.mjs") < commitMsg.indexOf("commitlint --edit"));
  assert.match(config, /pre-push:[\s\S]*use_stdin: true[\s\S]*git-hook-pre-push\.mjs/);
  assert.doesNotMatch(config, /--no-verify|LEFTHOOK=0/);
});
