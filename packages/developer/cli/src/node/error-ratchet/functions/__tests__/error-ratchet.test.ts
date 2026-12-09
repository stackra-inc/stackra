/**
 * Stackra file contract:
 * Purpose: hold `stackra error-ratchet` to its contract: oxlint's diagnostics are tallied per member (the longest
 *          member directory wins, other rules and stray files are ignored); a member above its baseline fails, one below
 *          it fails until the baseline is lowered, and a raise above the target branch fails; `--write` lowers entries
 *          and drops zeros but never raises one or adds a member, and seeds only when there is no baseline; the
 *          committed baseline parses to whole numbers under the ratchet's rules.
 * Boundary: pure functions only, plus a read of this checkout's committed baseline; starts no oxlint.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (tests live in tests folders); ADR 0232 (enforcement amendment of 2026-12-09); STA-3950.
 */
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "@stackra/testing";

import { ERROR_RATCHET_RULES } from "#node/error-ratchet/constants/error-ratchet-rules.constant";
import { errorRatchetFindings } from "#node/error-ratchet/functions/error-ratchet-findings.function";
import { loweredErrorBaseline } from "#node/error-ratchet/functions/lowered-error-baseline.function";
import { readErrorBaseline } from "#node/error-ratchet/functions/read-error-baseline.function";
import { tallyErrorSites } from "#node/error-ratchet/functions/tally-error-sites.function";

/** This checkout's root. */
const ROOT = fileURLToPath(new URL("../../../../../../../../", import.meta.url));

describe("tallyErrorSites", () => {
  it("counts each ratchet rule per member, the longest member directory first", () => {
    const counts = tallyErrorSites(
      [
        { code: "stackra(no-raw-throw)", filename: "packages/a/b/src/x.ts" },
        { code: "stackra(no-raw-throw)", filename: "./packages/a/b/src/y.ts" },
        { code: "stackra(no-raw-throw)", filename: "packages/a/b-c/src/z.ts" },
        { code: "stackra(no-silent-catch)", filename: "apps/web/src/main.tsx" },
        { code: "eslint(no-empty)", filename: "packages/a/b/src/x.ts" },
        { code: "stackra(no-raw-throw)", filename: "tools/scripts/x.mjs" },
      ],
      ["packages/a/b", "packages/a/b-c", "apps/web"],
      ERROR_RATCHET_RULES,
    );

    expect(counts).toEqual({
      "no-raw-throw": { "packages/a/b": 2, "packages/a/b-c": 1 },
      "no-silent-catch": { "apps/web": 1 },
    });
  });
});

describe("errorRatchetFindings", () => {
  it("fails a member above its baseline, and one with no baseline at all", () => {
    const findings = errorRatchetFindings(
      { "no-raw-throw": { "packages/a/b": 3, "packages/a/c": 1 } },
      { "no-raw-throw": { "packages/a/b": 2 } },
    );

    expect(findings.map(({ dir }) => dir)).toEqual(["packages/a/b", "packages/a/c"]);
    expect(findings[0]?.text).toMatch(/^no-raw-throw: 3 sites, above the baseline of 2 in /);
    expect(findings[1]?.text).toMatch(/above the baseline of 0/);
    expect(findings[0]?.text).toContain("BootError");
  });

  it("fails a member below its baseline until it is lowered", () => {
    const [finding] = errorRatchetFindings(
      { "no-silent-catch": {} },
      { "no-silent-catch": { "packages/a/b": 2 } },
    );

    expect(finding?.text).toMatch(
      /0 sites, below the baseline of 2: run `stackra error-ratchet --write`/,
    );
  });

  it("passes a member at its baseline, and fails a raise above the target branch", () => {
    const counts = { "no-raw-throw": { "packages/a/b": 4 } };
    const baseline = { "no-raw-throw": { "packages/a/b": 4 } };

    expect(errorRatchetFindings(counts, baseline)).toEqual([]);
    expect(errorRatchetFindings(counts, baseline, baseline)).toEqual([]);
    expect(
      errorRatchetFindings(counts, baseline, { "no-raw-throw": { "packages/a/b": 3 } }).map(
        ({ text }) => text,
      ),
    ).toEqual([
      "no-raw-throw: the baseline was raised from 3 to 4; it may only shrink: fix the new sites instead",
    ]);
  });
});

describe("loweredErrorBaseline", () => {
  it("lowers entries and drops zeros, never raising one or adding a member", () => {
    expect(
      loweredErrorBaseline(
        { "no-raw-throw": { a: 1, b: 9, c: 2 }, "no-silent-catch": {} },
        { "no-raw-throw": { a: 3, b: 4 }, "no-silent-catch": { d: 2 } },
      ),
    ).toEqual({ "no-raw-throw": { a: 1, b: 4 }, "no-silent-catch": {} });
  });

  it("seeds from the counts when there is no baseline", () => {
    expect(loweredErrorBaseline({ "no-raw-throw": { b: 2, a: 1 } })).toEqual({
      "no-raw-throw": { a: 1, b: 2 },
      "no-silent-catch": {},
    });
  });
});

describe("the committed baseline", () => {
  it("holds whole numbers above zero under the ratchet's rules only", () => {
    const baseline = readErrorBaseline(ROOT) ?? {};
    const rules = new Set(ERROR_RATCHET_RULES.map(({ name }) => name));

    expect(Object.keys(baseline).every((rule) => rules.has(rule))).toBe(true);
    for (const members of Object.values(baseline))
      for (const count of Object.values(members ?? {}))
        expect(Number.isInteger(count) && count > 0).toBe(true);
  });
});
