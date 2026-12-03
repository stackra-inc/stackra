/**
 * Stackra file contract:
 * Purpose: proves the records of the KPI band's rule say the same thing: the contract comment of `KpiGroupContractProps`,
 *          the file comment of the web `KpiGroup`, the comment of the band e2e test, the changeset and the ADR 0307 Note
 *          each state the Band of decision 18 as amended on 2026-12-03 (STA-3119), and none says the decision is still
 *          open.
 * Boundary: test only; reads those files as text, the way `gen-codes-documented.test.ts` reads the ADRs. It matches
 *           short phrases on text with its comment marks and line breaks removed, so re-wrapping a comment does not
 *           fail it. What the band does on screen is the unit tests' and the e2e test's.
 * Runtime: node
 * Governing contract: ADR 0022 (test placement); ADR 0307 (decision 18, as amended on 2026-12-03, STA-3119); ADR 0502
 *                     (decision 2); STA-3065.
 */
// @covers sta-3065:FR-004 sta-3065:FR-005 sta-3065:AC-004 sta-3065:AC-005 sta-3065:P-004
// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

/** The package's `src/` (this file is in `src/react/kpi-group/__tests__/`) and the repository root (seven levels up). */
const SRC = new URL("../../../", import.meta.url);
const ROOT = new URL("../../../../../../../", import.meta.url);
const ADR_DIR = new URL("apps/docs/src/docs/adr/", ROOT);

const CONTRACT = new URL("contracts/types/kpi-group-contract-props.type.ts", SRC);
const WEB_GROUP = new URL("react/kpi-group/kpi-group.tsx", SRC);
const E2E_TEST = new URL("react/kpi-group/__tests__/kpi-group.e2e.test.ts", SRC);
const CHANGESET = new URL(".changeset/ui-kpi-group-wrap.md", ROOT);

/**
 * Phrases that say the Band is still undecided. Built from parts so this file does not hold them itself: `git grep` for
 * them over the package (spec SC-003) must find no line about the Band.
 */
const STILL_OPEN = [
  ["owner", "must"],
  ["owner", "decision", "pending"],
  ["awaits", "the", "owner"],
  ["owner", "(?:still )?(?:has|have)", "to", "(?:decide|accept)"],
  ["owner", "has", "still", "to", "(?:decide|accept)"],
].map((parts) => new RegExp(parts.join("\\s+"), "i"));

/** A file's text with its comment marks removed and its white space collapsed to single spaces. */
function flat(text: string): string {
  return text
    .replaceAll(/^\s*(?:\/\*\*?|\*\/|\*|\/\/)/gm, " ")
    .replaceAll(/\s+/g, " ")
    .trim();
}

/** The leading comment of a source file, flattened. */
function headerOf(url: URL): string {
  const text = readFileSync(url, "utf8");
  return flat(text.slice(0, text.indexOf("*/")));
}

/** The ADR 0307 page, found by its number as `gen-codes-documented.test.ts` finds its ADRs. */
function adr0307(): string {
  const name = readdirSync(ADR_DIR).find(
    (file) => file.startsWith("0307-") && file.endsWith(".mdx"),
  );
  if (name === undefined) throw new Error("ADR 0307 is missing from apps/docs/src/docs/adr");
  return readFileSync(new URL(name, ADR_DIR), "utf8");
}

describe("the KPI band's records", () => {
  it("has a contract comment that gives the web rule, the native rule and the amended decision", () => {
    const comment = headerOf(CONTRACT);
    expect(comment).toMatch(/one row with dividers when its tiles fit/);
    expect(comment).toMatch(/wraps onto further rows when they do not/);
    expect(comment).toMatch(/on native it is two to a row and wraps/);
    expect(comment).toMatch(/ADR 0307 \(decision 18[^)]*as amended on 2026-12-03, STA-3119\)/);
  });

  it("has a web KpiGroup comment that names the amended decision and says what the band does", () => {
    const comment = headerOf(WEB_GROUP);
    expect(comment).toMatch(/decision 18 as amended on 2026-12-03 \(STA-3119, owner\)/);
    expect(comment).toMatch(/one row when the tiles fit at their minimum widths/);
    expect(comment).toMatch(/further rows when they do not/);
  });

  it("has a band e2e comment that names the amended decision", () => {
    expect(headerOf(E2E_TEST)).toMatch(/ADR 0307 decision 18 as amended on 2026-12-03, STA-3119/);
  });

  it("has a changeset that states the amended band", () => {
    const text = flat(readFileSync(CHANGESET, "utf8"));
    expect(text).toMatch(/decision 18 as amended on 2026-12-03 \(STA-3119, owner\)/);
    expect(text).toMatch(/one row when the tiles fit at their minimum widths/);
    expect(text).toMatch(/further rows when they do not/);
  });

  it("has an ADR 0307 Note dated 2026-12-03 that amends decision 18, and the front matter says so", () => {
    const text = flat(adr0307());
    expect(text).toMatch(
      /<Note> Amended 2026-12-03 \(STA-3119, owner\): in decision 18, a Band is one row when its tiles fit/,
    );
    expect(text).toMatch(/the Band wraps onto further rows, with fewer tiles to a row/);
    expect(text).toMatch(/native wraps into two columns/);
    expect(text).toMatch(/amended 2026-12-03 \(STA-3119\)/);
  });

  it("says nowhere that the owner has still to decide", () => {
    const records = {
      "the contract comment": flat(readFileSync(CONTRACT, "utf8")),
      "the web KpiGroup file": flat(readFileSync(WEB_GROUP, "utf8")),
      "the band e2e test": flat(readFileSync(E2E_TEST, "utf8")),
      "the changeset": flat(readFileSync(CHANGESET, "utf8")),
      "ADR 0307": flat(adr0307()),
    };
    for (const [name, text] of Object.entries(records))
      for (const phrase of STILL_OPEN)
        expect(text, `${name} matches ${phrase}`).not.toMatch(phrase);
  });
});
