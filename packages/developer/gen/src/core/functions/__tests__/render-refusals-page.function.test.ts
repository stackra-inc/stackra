/**
 * Stackra file contract:
 * Purpose: unit tests of `renderRefusalsPage`: front matter with the code count, the file contract, one heading per
 *          code whose slug is the code (the docs anchor), codes grouped under their phase in `REFUSAL_PHASES` order,
 *          an empty phase left out, each code's severity, cause and fix, and one trailing newline.
 * Boundary: test only; renders a small hand-built document and the real one.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3294 question 8 (the published refusal catalogue).
 */
import { describe, expect, it } from "@stackra/testing";

import { REFUSAL_PHASES } from "#core/constants/refusal-phases.constant";
import { refusalDocument } from "#core/functions/refusal-document.function";
import { renderRefusalsPage } from "#core/functions/render-refusals-page.function";
import type { RefusalDocument } from "#core/types/refusal-document.type";

/** A two-code document: one host refusal, one discovery warning. */
const SMALL: RefusalDocument = {
  notice: "generated",
  package: "@stackra/gen",
  docs: "https://docs.example/build/refusals",
  count: 2,
  refusals: [
    {
      code: "probe_path_taken",
      summary: "A probe route is taken.",
      cause: "An endpoint sits on the probe path.",
      fix: "Move the endpoint.",
      docs: "https://docs.example/build/refusals#probe_path_taken",
      phase: "host",
      severity: "refusal",
    },
    {
      code: "two_declarations_in_file",
      summary: "A file declares two kinds.",
      cause: "Two declarations share a file.",
      fix: "Split the file.",
      docs: "https://docs.example/build/refusals#two_declarations_in_file",
      phase: "discover",
      severity: "warning",
    },
  ],
};

describe(renderRefusalsPage, () => {
  const page = renderRefusalsPage(SMALL);

  it("opens with front matter that counts the codes, then the file contract", () => {
    expect(page.startsWith('---\ntitle: "Refusal codes"\n')).toBe(true);
    expect(page).toContain("(2 codes)");
    expect(page).toContain("{/* Stackra file contract:");
  });

  it("groups codes under their phase in run order and leaves an empty phase out", () => {
    const discovery = page.indexOf(`## ${REFUSAL_PHASES.discover.title}`);
    const host = page.indexOf(`## ${REFUSAL_PHASES.host.title}`);
    expect(discovery).toBeGreaterThan(0);
    expect(host).toBeGreaterThan(discovery);
    expect(page).not.toContain(`## ${REFUSAL_PHASES.migrations.title}`);
  });

  it("gives each code a bare heading, its summary, severity, cause and fix", () => {
    expect(page).toContain(
      [
        "### `probe_path_taken`",
        "",
        "A probe route is taken.",
        "",
        "- **Severity:** refusal: gen writes nothing until it is fixed.",
        "- **Cause:** An endpoint sits on the probe path.",
        "- **Fix:** Move the endpoint.",
      ].join("\n"),
    );
    expect(page).toContain("- **Severity:** warning: printed, and gen still writes.");
  });

  it("ends in exactly one newline", () => {
    expect(page.endsWith("Move the endpoint.\n")).toBe(true);
  });

  it("renders a heading for every code of the real catalogue", () => {
    const real = refusalDocument();
    const full = renderRefusalsPage(real);
    expect(real.refusals.filter((row) => !full.includes(`### \`${row.code}\`\n`))).toEqual([]);
  });
});
