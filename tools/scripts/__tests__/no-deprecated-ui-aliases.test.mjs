/**
 * Stackra file contract:
 * Purpose: Stackra's own code never uses the prop names STA-3297 kept as deprecated aliases of @stackra/ui (review
 *   M3), so no app sees a deprecation warning from code it does not own, and nothing breaks when 0.36.0 removes them:
 *   no `isPending` beside an `<ApprovalCard`, no `isSubmitting` beside a `<QuestionnaireCard`, no `isBusy` beside an
 *   `<ImportFlow`, no `isSaving` beside a `<SaveBar`, and no `key: "…"` item in a file that draws BarList,
 *   BulletChart, SunburstChart, TreeDiagram, TreemapChart, Sources, SourceChip or SourceMark, or builds a
 *   `SourceItem`.
 * Boundary: test only; reads the tracked and new files under `apps/` and `packages/`. Test files (`__tests__/`) are
 *   left out: they prove the aliases on purpose. A file-level heuristic, not a parser: a file that names a component
 *   and the alias word fails, and gets a line in ALLOWED with the reason if that is a false positive.
 * Runtime: node (node --test, in `pnpm validate`)
 * Governing contract: STA-3297 (aligned prop names; review M3); ADR 0303 decision 7.
 * Secrets: none.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const ROOT = join(import.meta.dirname, "..", "..", "..");

/** The source files of apps and packages, tracked or new, tests and generated output left out. */
const sources = () =>
  execFileSync(
    "git",
    [
      "ls-files",
      "--cached",
      "--others",
      "--exclude-standard",
      "--",
      ":(glob)apps/**/*.ts",
      ":(glob)apps/**/*.tsx",
      ":(glob)packages/**/*.ts",
      ":(glob)packages/**/*.tsx",
    ],
    { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  )
    .split("\n")
    .filter((path) => /\.(ts|tsx|mts)$/.test(path))
    .filter((path) => !path.includes("/__tests__/") && !path.includes("/node_modules/"))
    // the contracts that declare the aliases, and the readers that accept them
    .filter((path) => !path.startsWith("packages/design-system/ui/src/contracts/"))
    .filter((path) => !path.startsWith("packages/design-system/ui/src/core/"));

/** Files a rule would flag although they use no alias, each with the reason. */
const ALLOWED = new Map([
  // the components read their own deprecated prop to honour it
  ["packages/design-system/ui/src/react/approval-card/approval-card.tsx", "reads its own alias"],
  ["packages/design-system/ui/src/native/approval-card/approval-card.tsx", "reads its own alias"],
  [
    "packages/design-system/ui/src/react/questionnaire-card/questionnaire-card.tsx",
    "reads its own alias",
  ],
  [
    "packages/design-system/ui/src/native/questionnaire-card/questionnaire-card.tsx",
    "reads its own alias",
  ],
  ["packages/design-system/ui/src/react/import-flow/import-flow.tsx", "reads its own alias"],
  ["packages/design-system/ui/src/native/import-flow/import-flow.tsx", "reads its own alias"],
  ["packages/design-system/ui/src/react/save-bar/save-bar.tsx", "reads its own alias"],
  ["packages/design-system/ui/src/native/save-bar/save-bar.tsx", "reads its own alias"],
]);

/** Each busy alias and the component it belongs to. */
const BUSY = [
  ["ApprovalCard", "isPending"],
  ["QuestionnaireCard", "isSubmitting"],
  ["ImportFlow", "isBusy"],
  ["SaveBar", "isSaving"],
];

/** What marks a file as building one of the six item types. */
const ITEM_USER =
  /<(?:BarList|BulletChart|SunburstChart|TreeDiagram|TreemapChart|Sources|SourceChip|SourceMark)\b|\bSourceItem\b/;

test("no deprecated busy alias beside its component", () => {
  const found = [];
  for (const path of sources()) {
    if (ALLOWED.has(path)) continue;
    const text = readFileSync(join(ROOT, path), "utf8");
    for (const [component, alias] of BUSY) {
      if (new RegExp(`<${component}\\b`).test(text) && new RegExp(`\\b${alias}\\b`).test(text))
        found.push(`${path}: ${alias} on ${component} (use isLoading)`);
    }
  }
  assert.deepEqual(found, []);
});

test("no item named with the deprecated key", () => {
  const found = [];
  for (const path of sources()) {
    if (ALLOWED.has(path)) continue;
    const text = readFileSync(join(ROOT, path), "utf8");
    if (ITEM_USER.test(text) && /\bkey: ["'`]/.test(text))
      found.push(`${path}: key: on an item (use id)`);
  }
  assert.deepEqual(found, []);
});
