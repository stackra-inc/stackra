/**
 * Stackra file contract:
 * Purpose: hold every hand-written copy of gen's output paths to the one list, `GENERATED_GLOBS` of `@stackra/gen`
 *          (STA-3925): `.oxlintrc.jsonc` ignores exactly the entries marked `lintIgnored`, the pre-commit oxlint step in
 *          `lefthook.yml` excludes the same ones, `.oxfmtrc.jsonc` ignores the `formatIgnored` ones, `.gitattributes`
 *          marks the `linguistGenerated` ones `-diff linguist-generated`, the Quality Gate's drift step reads its
 *          pathspecs from the list (through `tools/scripts/generated-globs.mjs`) rather than a copy, and every
 *          committed file under a committed entry opens with that entry's notice, and `regen-push.yml`'s allow-list
 *          accepts exactly the `regenPushed` entries. No committed file outside the list opens with a gen notice. A path left out of one file, or a
 *          file that keeps a path the list dropped, fails here with the file and the path.
 * Boundary: reads the config files as text and lists committed files with `git ls-files`; runs no linter and no gen.
 *           Only the list's own globs are compared, so each file's other (non-gen) entries are not this test's concern.
 * Runtime: node
 * Governing contract: ADR 0022 (tests live in tests folders); ADR 0294 (decision 10); STA-3925.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { closeSync, openSync, readFileSync, readSync } from "node:fs";

import { GENERATED_GLOBS } from "../../../packages/developer/gen/src/core/constants/generated-globs.constant.ts";

/** Each entry's quoted glob as it appears in a JSONC ignore list (`"<glob>",`). */
const quoted = (glob) => `"${glob}"`;

/** The lines of `lefthook.yml`'s pre-commit oxlint step, trimmed (the `exclude:` list sits between it and gitleaks). */
function lefthookOxlintLines() {
  const lefthook = readFileSync("lefthook.yml", "utf8");
  return lefthook
    .slice(lefthook.indexOf("- name: oxlint"), lefthook.indexOf("- name: gitleaks"))
    .split("\n")
    .map((line) => line.trim());
}

/** The first `bytes` bytes of a file as UTF-8: enough to hold any emitter's notice. */
function head(path, bytes = 512) {
  const fd = openSync(path, "r");
  try {
    const buffer = Buffer.alloc(bytes);
    const read = readSync(fd, buffer, 0, bytes, 0);
    return buffer.subarray(0, read).toString("utf8");
  } finally {
    closeSync(fd);
  }
}

test("the list is well formed: unique ids and globs, drift only on committed paths, notices on committed paths", () => {
  const ids = new Set();
  const globs = new Set();
  for (const entry of GENERATED_GLOBS) {
    assert.ok(!ids.has(entry.id), `duplicate id ${entry.id}`);
    assert.ok(!globs.has(entry.glob), `duplicate glob ${entry.glob}`);
    ids.add(entry.id);
    globs.add(entry.glob);
    if (entry.drift)
      assert.ok(entry.committed, `${entry.id}: the drift step can only compare a committed path`);
    if (entry.committed) {
      assert.equal(
        typeof entry.notice,
        "string",
        `${entry.id}: a committed path names the notice it opens with`,
      );
      if (!entry.drift)
        assert.ok(entry.reason, `${entry.id}: a committed path outside the drift step says why`);
    } else {
      assert.equal(
        entry.notice,
        null,
        `${entry.id}: a path that is never committed has no notice to check`,
      );
    }
  }
});

test(".oxlintrc.jsonc and the pre-commit oxlint step ignore exactly the lintIgnored entries", () => {
  const oxlintrc = readFileSync(".oxlintrc.jsonc", "utf8");
  const lefthook = lefthookOxlintLines();
  for (const entry of GENERATED_GLOBS) {
    const inOxlint = oxlintrc.includes(quoted(entry.glob));
    const inLefthook = lefthook.includes(`- ${quoted(entry.glob)}`);
    assert.equal(
      inOxlint,
      entry.lintIgnored,
      `.oxlintrc.jsonc ignorePatterns and GENERATED_GLOBS disagree on ${entry.glob}`,
    );
    assert.equal(
      inLefthook,
      entry.lintIgnored,
      `lefthook.yml's oxlint exclude and GENERATED_GLOBS disagree on ${entry.glob}`,
    );
  }
});

test(".oxfmtrc.jsonc ignores exactly the formatIgnored entries", () => {
  const oxfmtrc = readFileSync(".oxfmtrc.jsonc", "utf8");
  for (const entry of GENERATED_GLOBS) {
    assert.equal(
      oxfmtrc.includes(quoted(entry.glob)),
      entry.formatIgnored,
      `.oxfmtrc.jsonc ignorePatterns and GENERATED_GLOBS disagree on ${entry.glob}`,
    );
  }
});

test(".gitattributes marks exactly the linguistGenerated entries as generated", () => {
  const lines = readFileSync(".gitattributes", "utf8")
    .split("\n")
    .map((line) => line.trim().split(/\s+/));
  for (const entry of GENERATED_GLOBS) {
    const line = lines.find(([pattern]) => pattern === entry.glob);
    const marked =
      line !== undefined && line.includes("-diff") && line.includes("linguist-generated");
    assert.equal(
      marked,
      entry.linguistGenerated,
      `.gitattributes and GENERATED_GLOBS disagree on ${entry.glob}`,
    );
  }
});

test("the Quality Gate's drift step reads its paths from the list, not a copy", () => {
  const ci = readFileSync(".github/workflows/ci.yml", "utf8");
  const start = ci.indexOf("- name: Committed manifests match gen");
  assert.ok(start >= 0, "ci.yml has no `Committed manifests match gen` step");
  const step = ci.slice(start, ci.indexOf("- name:", start + 1));
  assert.match(
    step,
    /node tools\/scripts\/generated-globs\.mjs --drift/,
    "the drift step does not read GENERATED_GLOBS",
  );
  for (const entry of GENERATED_GLOBS) {
    assert.ok(
      !step.includes(`'${entry.pathspec}'`),
      `the drift step still hard-codes ${entry.pathspec}`,
    );
  }
  const printed = execFileSync(process.execPath, ["tools/scripts/generated-globs.mjs", "--drift"], {
    encoding: "utf8",
  });
  assert.deepEqual(
    printed.trim().split("\n"),
    GENERATED_GLOBS.filter((entry) => entry.drift).map((entry) => entry.pathspec),
  );
});

test("regen-push.yml's allow-list accepts exactly the regenPushed entries", () => {
  const workflow = readFileSync(".github/workflows/regen-push.yml", "utf8");
  const line = workflow.split("\n").find((text) => text.trim().startsWith("generated='"));
  assert.ok(line, "regen-push.yml has no `generated='…'` pattern");
  const pattern = new RegExp(line.trim().slice("generated='".length, -1));
  for (const entry of GENERATED_GLOBS) {
    assert.equal(
      pattern.test(entry.example),
      entry.regenPushed,
      `regen-push.yml's generated pattern and GENERATED_GLOBS disagree on ${entry.glob} (${entry.example})`,
    );
  }
});

test("every committed generated file opens with its entry's notice, and no uncommitted entry has a tracked file", () => {
  for (const entry of GENERATED_GLOBS) {
    const files = execFileSync("git", ["ls-files", "-z", "--", entry.pathspec], {
      encoding: "utf8",
    })
      .split("\0")
      .filter(Boolean)
      // Gen's golden trees and test fixtures hold expected output under other names; only real output counts.
      .filter((file) => !/(^|\/)(__golden__|__fixtures__|__tests__)\//.test(file));
    if (!entry.committed) {
      assert.deepEqual(
        files,
        [],
        `${entry.id} is marked not committed, but git tracks ${files.join(", ")}`,
      );
      continue;
    }
    const wrong = files.filter((file) => !head(file).includes(entry.notice));
    assert.deepEqual(wrong, [], `${entry.id}: these files do not open with "${entry.notice}"`);
  }
});

/**
 * A gen notice where a file starts: a comment line (`//`, `--`, `#`, ` * `, `/**`) or a JSON `"$comment"` opening with
 * "generated by stackra gen", any case, `@generated` included. Prose that only mentions the words does not match.
 */
const NOTICE_LINE =
  /^\s*(?:(?:\/\/|--|#|\/\*\*?|\*)\s*@?|"\$comment":\s*")generated by stackra gen/im;

test("no committed file outside the list opens with a gen notice", () => {
  const files = execFileSync("git", ["ls-files", "-z"], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  })
    .split("\0")
    .filter(Boolean)
    .filter((file) => !/(^|\/)(__golden__|__tests__|__fixtures__)\//.test(file));
  const listed = new Set(
    GENERATED_GLOBS.flatMap((entry) =>
      execFileSync("git", ["ls-files", "-z", "--", entry.pathspec], { encoding: "utf8" }).split(
        "\0",
      ),
    ).filter(Boolean),
  );
  const strays = files.filter((file) => {
    if (listed.has(file)) return false;
    try {
      return NOTICE_LINE.test(head(file));
    } catch {
      return false; // a submodule link or a file the checkout lacks has no header to read
    }
  });
  assert.deepEqual(
    strays,
    [],
    "these files carry gen's notice but no GENERATED_GLOBS row matches them; add the row",
  );
});
