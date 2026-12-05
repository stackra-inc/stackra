/**
 * Stackra file contract:
 * Purpose: unit tests of `explainRefusal`: one code's summary, severity, phase, cause, fix and docs link; the code is
 *          matched after trimming and lower-casing; no code lists every code with its severity and summary; input
 *          that is no code is an error that never echoes it; an unknown code is an error that names the codes of its
 *          family; an empty catalogue is an error that points at
 *          `@stackra/gen/refusals.json`.
 * Boundary: test only; pure, on two hand-written rows.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3294 question 8 (the published refusal catalogue).
 */
import { describe, expect, it } from "@stackra/testing";

import { explainRefusal } from "#node/functions/explain-refusal.function";
import type { LocalRefusal } from "#node/types/local-refusal.type";

/** Two catalogue rows of the same family. */
const ROWS: readonly LocalRefusal[] = [
  {
    code: "migration_cycle",
    summary: "Migrations depend on each other in a loop.",
    cause: "Two migrations name each other in `after`.",
    fix: "Remove one of the `after` entries.",
    docs: "https://docs.example/build/refusals#migration_cycle",
    phase: "migrations",
    severity: "refusal",
  },
  {
    code: "migration_rule_frozen",
    summary: "A released migration rule changed.",
    cause: "A rule of a released migration was edited.",
    fix: "Add a new migration instead.",
    docs: "https://docs.example/build/refusals#migration_rule_frozen",
    phase: "migrations",
    severity: "warning",
  },
];

describe(explainRefusal, () => {
  it("explains one code with its severity, phase, cause, fix and docs link", () => {
    expect(explainRefusal(ROWS, "migration_cycle")).toEqual({
      text: [
        "# `migration_cycle`",
        "",
        "Migrations depend on each other in a loop.",
        "",
        "- Severity: refusal",
        "- Phase: migrations",
        "- Cause: Two migrations name each other in `after`.",
        "- Fix: Remove one of the `after` entries.",
        "- Docs: https://docs.example/build/refusals#migration_cycle",
      ].join("\n"),
      isError: false,
    });
  });

  it("matches a code after trimming and lower-casing it", () => {
    expect(explainRefusal(ROWS, "  MIGRATION_CYCLE ").isError).toBe(false);
  });

  it("lists every code with its severity and summary when no code is given", () => {
    for (const code of [undefined, "", "   "]) {
      const { text, isError } = explainRefusal(ROWS, code);
      expect(isError).toBe(false);
      expect(text).toContain("2 gen refusal codes");
      expect(text).toContain(
        "- `migration_rule_frozen` (warning): A released migration rule changed.",
      );
    }
  });

  it("refuses input that is no code without echoing it", () => {
    for (const input of ["<script>", "migration cycle", "a".repeat(65)]) {
      const { text, isError } = explainRefusal(ROWS, input);
      expect(isError).toBe(true);
      expect(text).toContain("That is not a refusal code");
      expect(text).not.toContain(input);
    }
  });

  it("refuses an unknown code and names the codes of its family", () => {
    const { text, isError } = explainRefusal(ROWS, "migration_loop");
    expect(isError).toBe(true);
    expect(text).toContain("Unknown refusal code: `migration_loop`.");
    expect(text).toContain("`migration_cycle`, `migration_rule_frozen`");
    expect(explainRefusal(ROWS, "nothing").text).not.toContain("same family");
  });

  it("says the catalogue is not loaded when there is none", () => {
    expect(explainRefusal([], "migration_cycle")).toMatchObject({
      isError: true,
      text: expect.stringContaining("@stackra/gen/refusals.json"),
    });
  });
});
