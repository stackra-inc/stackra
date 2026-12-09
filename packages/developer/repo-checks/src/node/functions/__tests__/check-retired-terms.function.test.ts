/**
 * Stackra file contract:
 * Purpose: unit tests of `checkRetiredTerms` and `readRetiredTerms` (STA-3945, STA-3947): an Accepted ADR that names a
 *          retired term needs a dated ruling note; one that is superseded, rejected or proposed is history; a user-doc
 *          page may not name a retired term except on a line that says it is retired, and upgrade notes are not read; a
 *          repository with no register is not checked; a broken register is a finding.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: STA-3945; STA-3947; ADR 0547; ADR 0022 (test placement).
 */
import { describe, expect, it } from "@stackra/testing";

import { checkRetiredTerms } from "#node/functions/check-retired-terms.function";
import { readRetiredTerms } from "#node/functions/read-retired-terms.function";

const ADR = "apps/docs/src/docs/adr/";
const DOCS = "apps/docs/src/docs/";
const TERMS = [
  "- id: encore-cloud",
  "  label: Encore Cloud",
  '  pattern: "Encore Cloud"',
  '  ruling: "Encore Cloud is no longer a target."',
  "- id: spec-gate",
  "  label: the spec gate",
  '  pattern: "spec[ -]gate"',
  "  flags: i",
  '  ruling: "The spec gate is retired."',
  "",
].join("\n");

/** An ADR page with the given status and body. */
const adr = (name: string, status: string, body: string) => ({
  path: `${ADR}${name}.mdx`,
  text: `---\ntitle: "${name}"\ndescription: "${status} · 2026-10-19"\nstatus: ${status.toLowerCase()}\n---\n\n${body}\n`,
});

describe("readRetiredTerms", () => {
  it("reads the terms and refuses a missing field, a repeated id and a bad pattern", () => {
    const read = readRetiredTerms(TERMS);
    expect(read.problems).toEqual([]);
    expect(read.terms.map((term) => term.id)).toEqual(["encore-cloud", "spec-gate"]);
    expect(read.terms[1]?.pattern.test("The SPEC GATE")).toBe(true);
    expect(readRetiredTerms("- id: a\n").problems[0]).toContain(
      "needs id, label, pattern and ruling",
    );
    expect(readRetiredTerms(`${TERMS}${TERMS}`).problems[0]).toContain("used twice");
    expect(
      readRetiredTerms('- id: a\n  label: A\n  pattern: "("\n  ruling: r\n').problems[0],
    ).toContain("not a regular expression");
    expect(readRetiredTerms("a: b").problems[0]).toContain("must be a list");
  });
});

describe("checkRetiredTerms", () => {
  it("does not check a repository with no register", () => {
    expect(checkRetiredTerms([adr("0001-a", "Accepted", "Encore Cloud")], undefined)).toEqual([]);
  });

  it("asks an Accepted ADR that names a retired term for a dated ruling note", () => {
    const files = [
      adr("0001-a", "Accepted", "We deploy to Encore Cloud."),
      adr("0002-b", "Accepted", "Ruling note 2026-12-09. Encore Cloud is gone.\n\nEncore Cloud."),
      adr("0003-c", "Accepted", "No retired word here."),
    ];
    expect(checkRetiredTerms(files, TERMS)).toEqual([
      `${ADR}0001-a.mdx: Accepted, but names Encore Cloud (retired) and carries no ruling note; add "Ruling note YYYY-MM-DD" saying what replaced it (pnpm adr:frontmatter --rulings --write)`,
    ]);
  });

  it("leaves a superseded, rejected or proposed ADR alone", () => {
    const files = ["Superseded", "Rejected", "Proposed"].map((status, at) =>
      adr(`000${at + 1}-x`, status, "Encore Cloud and the spec gate."),
    );
    expect(checkRetiredTerms(files, TERMS)).toEqual([]);
  });

  it("refuses a retired term on a user-doc line unless the line says it is retired", () => {
    const files = [
      {
        path: `${DOCS}runway.mdx`,
        text: "Each kind has a provider: Encore Cloud for services.\nThe spec gate is retired in 0.34.0.\n",
      },
      { path: `${DOCS}customers/upgrading/0-34.mdx`, text: "The spec gate is gone." },
      { path: `${DOCS}runway.ar.mdx`, text: "Encore Cloud" },
      { path: "README.md", text: "Encore Cloud" },
    ];
    expect(checkRetiredTerms(files, TERMS)).toEqual([
      `${DOCS}runway.mdx:1: names Encore Cloud, which is retired; say what Stackra does today (Runway deploys services), or say plainly that it is retired`,
      `${DOCS}runway.ar.mdx:1: names Encore Cloud, which is retired; say what Stackra does today (Runway deploys services), or say plainly that it is retired`,
    ]);
  });

  it("reports a register that does not parse", () => {
    expect(checkRetiredTerms([], "- [")[0]).toContain("apps/docs/adr/retired-terms.yaml");
  });
});
