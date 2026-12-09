/**
 * Stackra file contract:
 * Purpose: the error lint of gen's emitted code (STA-3950). Gen writes its output from string templates, so no lint
 *          ever reads what it emits; this test runs the house rules `stackra/no-raw-throw` and
 *          `stackra/no-silent-catch`, with `preserve-caught-error`, over every emitted `.ts`/`.tsx` file of the golden fixtures
 *          (`__golden__/<fixture>/expected/`, the output `golden.test.ts` freezes) and holds the distinct offending lines
 *          to `fixtures/emitted-lint-baseline.yaml`. A new raw throw or silent catch in a template fails; a fixed one
 *          fails until its line leaves the baseline, so the baseline only shrinks.
 * Boundary: test only; copies the emitted files into a temporary folder under neutral names (the expected trees sit
 *           under `.stackra/` and `__golden__/`, which the rules exempt as generated code and fixtures), runs gen's
 *           oxlint once with only the two rules on, the house plugin loaded from its source as the base preset loads
 *           it, and removes the folder. A line is matched by its trimmed text, so one template counted in many
 *           fixtures is one entry.
 * Runtime: node (vitest)
 * Governing contract: ADR 0232 (enforcement amendment of 2026-12-09); ADR 0022 (test placement); STA-1320 (the golden
 *                     fixtures); STA-3950.
 */
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, describe, expect, it } from "@stackra/testing";
import { parse, stringify } from "yaml";

/** The golden fixtures, gen's oxlint, the house plugin's loader and the committed baseline. */
const GOLDEN = fileURLToPath(new URL("../../../__golden__/", import.meta.url));
const OXLINT = fileURLToPath(new URL("../../../node_modules/.bin/oxlint", import.meta.url));
const PLUGIN = fileURLToPath(
  new URL("../../../../../tooling/oxlint/src/plugins/stackra.mjs", import.meta.url),
);
const BASELINE = fileURLToPath(new URL("fixtures/emitted-lint-baseline.yaml", import.meta.url));

/** The leading comment block of a seeded baseline. */
const HEADER = [
  "# Stackra file contract:",
  "# Purpose: the baseline of gen's emitted-code error lint (emitted-lint.test.ts, STA-3950): per rule, the distinct",
  "#          trimmed lines of gen's golden output that still throw a raw Error, swallow a caught error or drop its cause. A new line",
  "#          fails the test, and so does a line here that the templates no longer emit: remove it with the fix. Never",
  "#          add one (ADR 0232 enforcement amendment of 2026-12-09; the burn-down is STA-3959).",
  "# Owner: release-operations · Secrets: forbidden",
  "",
].join("\n");

/** The rules this test runs: the short name oxlint prints in `plugin(rule)` to the name its config takes. */
const RULE_KEYS = {
  "no-raw-throw": "stackra/no-raw-throw",
  "no-silent-catch": "stackra/no-silent-catch",
  // A new error thrown in a catch passes the caught one as its `cause` (on in the repository's lint already).
  "preserve-caught-error": "preserve-caught-error",
} as const;

/** The rules' short names. */
const RULES = Object.keys(RULE_KEYS) as (keyof typeof RULE_KEYS)[];

/** An emitted source file, by the suffix the golden copy carries. */
const EMITTED = /\.(?:[cm]?ts|tsx|[cm]?js)\.golden$/;

/** Every emitted source file under the fixtures' `expected/` trees, as absolute paths. */
function emittedFiles(): string[] {
  return readdirSync(GOLDEN, { recursive: true, encoding: "utf8" })
    .filter((path) => path.split(/[/\\]/).includes("expected") && EMITTED.test(path))
    .map((path) => join(GOLDEN, path));
}

/** The temporary folder the emitted files are linted in. */
const temp = mkdtempSync(join(tmpdir(), "gen-emitted-lint-"));

afterAll(() => rmSync(temp, { recursive: true, force: true }));

/**
 * Lints the emitted files and returns the distinct offending lines per rule.
 *
 * @returns rule name to the sorted, trimmed source lines it reported.
 */
function offendingLines(): Record<string, string[]> {
  const src = join(temp, "src");
  mkdirSync(src, { recursive: true });
  // Neutral names: `<n>-<base>` with the `.golden` suffix dropped, so no path segment reads as exempt.
  const files = emittedFiles().map((path, index) => {
    const name = `${index}-${basename(path, ".golden").replaceAll(/\.(?:config|test|spec|stories|gen|generated)\./g, ".")}`;
    const text = readFileSync(path, "utf8");
    writeFileSync(join(src, name), text);
    return { name, lines: text.split("\n") };
  });
  const config = join(temp, "oxlintrc.json");
  writeFileSync(
    config,
    JSON.stringify({
      plugins: [],
      jsPlugins: [PLUGIN],
      categories: { correctness: "off", suspicious: "off" },
      rules: Object.fromEntries(RULES.map((rule) => [RULE_KEYS[rule], "error"])),
    }),
  );
  const run = spawnSync(OXLINT, ["-c", config, "--disable-nested-config", "-f", "json", src], {
    cwd: temp,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  const diagnostics =
    (
      JSON.parse(run.stdout) as {
        readonly diagnostics?: readonly {
          readonly code?: string;
          readonly filename?: string;
          readonly labels?: readonly { readonly span?: { readonly line?: number } }[];
        }[];
      }
    ).diagnostics ?? [];
  const found: Record<string, Set<string>> = Object.fromEntries(
    RULES.map((rule) => [rule, new Set<string>()]),
  );
  for (const { code = "", filename = "", labels = [] } of diagnostics) {
    const rule = RULES.find((name) => code.endsWith(`(${name})`));
    const file = files.find(({ name }) => filename.endsWith(name));
    const line = labels[0]?.span?.line;
    if (rule === undefined || file === undefined || line === undefined) continue;
    found[rule]?.add((file.lines[line - 1] ?? "").trim());
  }
  return Object.fromEntries(
    RULES.map((rule) => [rule, [...(found[rule] ?? [])].sort((a, b) => (a < b ? -1 : 1))]),
  );
}

describe("gen's emitted code", () => {
  it("adds no raw throw or silent catch beyond the baseline, and the baseline only shrinks", () => {
    expect(existsSync(OXLINT), "gen's oxlint is installed").toBe(true);
    expect(emittedFiles().length).toBeGreaterThan(100);
    const found = offendingLines();
    if (!existsSync(BASELINE)) {
      // The first run only: seed the baseline from today's templates, then fail so it is reviewed and committed.
      writeFileSync(BASELINE, HEADER + stringify(found));
      throw new Error(`seeded ${BASELINE}; review and commit it, then run the test again`);
    }
    const baseline = (parse(readFileSync(BASELINE, "utf8")) ?? {}) as Record<string, string[]>;

    for (const rule of RULES) {
      const allowed = new Set(baseline[rule] ?? []);
      const now = new Set(found[rule] ?? []);
      expect(
        [...now].filter((line) => !allowed.has(line)),
        `${rule}: new in gen's templates; throw a Refusal or BootError, or report the caught error (ADR 0232)`,
      ).toEqual([]);
      expect(
        [...allowed].filter((line) => !now.has(line)),
        `${rule}: fixed in gen's templates; remove these lines from fixtures/emitted-lint-baseline.yaml`,
      ).toEqual([]);
    }
  });
});
