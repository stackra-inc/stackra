/**
 * Stackra file contract:
 * Purpose: hold the pre-commit oxlint step in `lefthook.yml` to `.oxlintrc.jsonc`: every generated source path and
 *          every fixture folder oxlint ignores is excluded from the step too. oxlint exits 1 when every file it is given
 *          is ignored, so a commit of only regenerated files (a package's `entities.gen.ts`) or only lint fixtures (a
 *          `__tests__/fixtures/` file that imports what the preset bans, on purpose) would be refused by a hook that has
 *          nothing to lint.
 * Boundary: reads the two files as text; no hook runs.
 * Runtime: node
 * Governing contract: ADR 0022 (tests live in tests folders); STA-2588 (the refused gen-output commit).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * The paths `.oxlintrc.jsonc` ignores that a commit may stage on their own: generated source, and the fixtures that
 * hold lint violations on purpose (their tests lint them with the preset directly, and Semgrep's with `semgrep --test`).
 */
const IGNORED = [
  "packages/*/*/src/node/entities.gen.ts",
  "**/encore.gen/**",
  "packages/*/api-client/src/generated/**",
  "**/__tests__/fixtures/**",
  "tools/security/semgrep/__tests__/__fixtures__/**",
];

test("the pre-commit oxlint step excludes every generated or fixture path oxlint ignores", () => {
  const oxlintrc = readFileSync(".oxlintrc.jsonc", "utf8");
  const lefthook = readFileSync("lefthook.yml", "utf8");
  const excluded = lefthook
    .slice(lefthook.indexOf("- name: oxlint"), lefthook.indexOf("- name: gitleaks"))
    .split("\n")
    .map((line) => line.trim());
  for (const path of IGNORED) {
    assert.ok(oxlintrc.includes(`"${path}"`), `.oxlintrc.jsonc no longer ignores ${path}`);
    assert.ok(
      excluded.some((line) => line === `- "${path}"`),
      `lefthook's oxlint step does not exclude ${path}`,
    );
  }
});
