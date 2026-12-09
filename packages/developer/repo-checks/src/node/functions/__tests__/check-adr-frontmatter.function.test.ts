/**
 * Stackra file contract:
 * Purpose: unit tests of `checkAdrFrontmatter` and `adrFrontmatterOf` (STA-3943): consistent frontmatter passes and a
 *          repository without ADR pages is not checked; a missing, unknown or disagreeing `status`, a superseded page
 *          with no `supersededBy`, a non-superseded page with one, a number with no page or a self-reference, a one-sided
 *          supersession, a description naming a superseder the list lacks, and frontmatter that is broken or has a
 *          non-string number are findings.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: STA-3943; ADR 0547; ADR 0022 (test placement).
 */
import { describe, expect, it } from "@stackra/testing";

import { adrFrontmatterOf } from "#node/functions/adr-frontmatter-of.function";
import { checkAdrFrontmatter } from "#node/functions/check-adr-frontmatter.function";

const ADR = "apps/docs/src/docs/adr/";

/** An ADR page with the given description and extra frontmatter lines. */
const page = (name: string, description: string, ...front: string[]) => ({
  path: `${ADR}${name}.mdx`,
  text: `---\ntitle: "${name}"\ndescription: "${description}"\n${front.join("\n")}\n---\n\nBody.\n`,
});

/** A consistent trio: 0001 superseded by 0002, which supersedes it, and 0003 accepted. */
const PAGES = [
  page(
    "0001-first",
    "Superseded by 0002 · 2026-10-19",
    "status: superseded",
    'supersededBy: ["0002"]',
  ),
  page("0002-second", "Accepted · 2026-10-20", "status: accepted", 'supersedes: ["0001"]'),
  page("0003-third", "Accepted, amended by 0002 · 2026-10-21", "status: accepted"),
];

describe("adrFrontmatterOf", () => {
  it("reads the status and both lists, and reports what is not a quoted number", () => {
    expect(
      adrFrontmatterOf('---\nstatus: superseded\nsupersededBy: ["0510", "0547"]\n---\n'),
    ).toEqual({
      status: "superseded",
      supersedes: [],
      supersededBy: ["0510", "0547"],
      problems: [],
    });
    expect(adrFrontmatterOf("---\nsupersedes: [67]\n---\n").problems).toEqual([
      "supersedes holds 67; write each ADR number as a quoted string",
    ]);
    expect(adrFrontmatterOf("---\nsupersedes: 0067\n---\n").problems).toEqual([
      "supersedes must be a list of quoted four-digit ADR numbers",
    ]);
    expect(adrFrontmatterOf("no frontmatter").problems).toEqual(["no frontmatter"]);
    expect(adrFrontmatterOf("---\na: [\n---\n").problems[0]).toContain("does not parse");
  });
});

describe("checkAdrFrontmatter", () => {
  it("accepts consistent frontmatter and ignores other files and repositories without ADRs", () => {
    expect(checkAdrFrontmatter([...PAGES, { path: "README.md", text: "" }])).toEqual([]);
    expect(checkAdrFrontmatter([{ path: "README.md", text: "" }])).toEqual([]);
  });

  it("reports a missing, unknown or disagreeing status", () => {
    const files = [
      page("0001-a", "Accepted · 2026-10-19"),
      page("0002-b", "Accepted · 2026-10-19", "status: done"),
      page("0003-c", "Accepted · 2026-10-19", "status: proposed"),
    ];
    expect(checkAdrFrontmatter(files)).toEqual([
      `${ADR}0001-a.mdx: no status in the frontmatter; add status: accepted (ADR template; pnpm adr:frontmatter --write backfills it)`,
      `${ADR}0002-b.mdx: status "done"; use one of proposed, accepted, deferred, rejected, superseded`,
      `${ADR}0003-c.mdx: the frontmatter says status: proposed, but the description opens with accepted`,
    ]);
  });

  it("reports a superseded page with no superseder and a live page with one", () => {
    const files = [
      page("0001-a", "Superseded by 0002 · 2026-10-19", "status: superseded"),
      page("0002-b", "Accepted · 2026-10-19", "status: accepted", 'supersededBy: ["0001"]'),
    ];
    expect(checkAdrFrontmatter(files)).toEqual([
      `${ADR}0001-a.mdx: superseded, but supersededBy names no ADR`,
      `${ADR}0001-a.mdx: the description says superseded by 0002, but supersededBy does not list it`,
      `${ADR}0002-b.mdx: supersededBy is set, but the status is accepted; only a superseded ADR has one`,
      `${ADR}0002-b.mdx: superseded by 0001, but ${ADR}0001-a.mdx does not list 0002 in supersedes`,
    ]);
  });

  it("reports numbers with no page, the ADR itself, a bad number and a one-sided supersession", () => {
    const files = [
      page(
        "0001-a",
        "Accepted · 2026-10-19",
        "status: accepted",
        'supersedes: ["0009", "0001", "x1"]',
      ),
      page("0002-b", "Accepted · 2026-10-19", "status: accepted", 'supersedes: ["0003"]'),
      page(
        "0003-c",
        "Superseded by 0002 · 2026-10-19",
        "status: superseded",
        'supersededBy: ["0002"]',
      ),
      page("0004-d", "Accepted · 2026-10-19", "status: accepted", 'supersedes: ["0003"]'),
    ];
    expect(checkAdrFrontmatter(files)).toEqual([
      `${ADR}0001-a.mdx: supersedes names ADR 0009, which has no page`,
      `${ADR}0001-a.mdx: supersedes names the ADR itself`,
      `${ADR}0001-a.mdx: supersedes holds "x1", which is not a four-digit ADR number`,
      `${ADR}0004-d.mdx: supersedes 0003, but ${ADR}0003-c.mdx does not list 0004 in supersededBy`,
    ]);
  });

  it("reports a page with broken frontmatter", () => {
    const broken = {
      path: `${ADR}0001-a.mdx`,
      text: "---\ndescription: x\nsupersedes: [67]\n---\n",
    };
    expect(checkAdrFrontmatter([broken])).toEqual([
      `${ADR}0001-a.mdx: supersedes holds 67; write each ADR number as a quoted string`,
      `${ADR}0001-a.mdx: no status in the frontmatter; add status: accepted (ADR template; pnpm adr:frontmatter --write backfills it)`,
    ]);
  });
});
