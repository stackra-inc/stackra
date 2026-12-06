/**
 * Stackra file contract:
 * Purpose: guards the legal and support drafts in `drafts/legal/` until the owner and a lawyer approve them: each
 *          expected draft exists; none is published (no copy under `src/docs/`, no navigation entry or redirect in
 *          `src/config/docs.config.ts`); each opens with the draft notice and then the review checklist before any
 *          other section; each says it is not legal advice and still holds `[PLACEHOLDER: ...]` markers; each names
 *          the legal entity exactly as `LICENSE` does, with no other spelling; the Pro summary says "early access
 *          by agreement"; the privacy notice keeps the no-telemetry statement; the disclosure policy keeps the
 *          report routes of `SECURITY.md`.
 * Boundary: test only; reads files of this member, writes nothing.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0076 (no package calls home); launch checklist 2026-12-06
 *                     items A31, A37, A38, B17; STA-1576.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "@stackra/testing";

/** `apps/docs/drafts/legal/`, the folder under test. */
const DRAFTS = fileURLToPath(new URL("..", import.meta.url));
/** `apps/docs/`, the docs member. */
const MEMBER = join(DRAFTS, "..", "..");
/** The repository root, where `LICENSE` sits. */
const ROOT = join(MEMBER, "..", "..");

/** The drafts awaiting approval. A published page leaves this list (see `README.md`). */
const EXPECTED = [
  "acceptable-use",
  "privacy",
  "pro-licence-summary",
  "support-terms",
  "terms",
  "vulnerability-disclosure",
] as const;

/** The entity name as `LICENSE` spells it; the test also checks `LICENSE` still does. */
const ENTITY = "Figentra Technologies L.L.C.";

/** Spellings of the entity that must not appear (checklist A38: one legal name). */
const WRONG_ENTITY = [
  /Figentra Technologies LLC/,
  /Figentra Technologies, L\.L\.C\./,
  /Figentra L\.L\.C\./,
  /Figentra LLC/,
  /Figentra Technology L\.L\.C\./,
];

/** Reads one draft by its name. */
function draft(name: string): string {
  return readFileSync(join(DRAFTS, `${name}.mdx`), "utf8");
}

/** A page with every run of whitespace made one space, so a rewrapped line still matches. */
function flat(text: string): string {
  return text.replaceAll(/\s+/g, " ");
}

/** The second-level headings of a page, in order. */
function headings(text: string): string[] {
  return [...text.matchAll(/^## (.+)$/gm)].map((match) => match[1] ?? "");
}

describe("the legal drafts", () => {
  it("holds exactly the expected drafts", () => {
    const found = readdirSync(DRAFTS)
      .filter((file) => file.endsWith(".mdx"))
      .map((file) => file.replace(/\.mdx$/, ""));
    expect(found).toHaveLength(EXPECTED.length);
    expect(found).toEqual(expect.arrayContaining([...EXPECTED]));
  });

  it("names the entity as LICENSE does", () => {
    expect(readFileSync(join(ROOT, "LICENSE"), "utf8")).toContain(ENTITY);
  });

  // Checked per draft, so publishing one page (README steps 3 to 6) never trips the check for the others.
  it("publishes no draft while it is a draft", () => {
    const config = readFileSync(join(MEMBER, "src", "config", "docs.config.ts"), "utf8");
    for (const name of EXPECTED) {
      expect(existsSync(join(MEMBER, "src", "docs", "legal", `${name}.mdx`))).toBe(false);
      expect(existsSync(join(MEMBER, "src", "docs", `${name}.mdx`))).toBe(false);
      expect(config).not.toContain(`legal/${name}`);
      expect(config).not.toMatch(new RegExp(`["']/${name}["']`));
    }
  });

  for (const name of EXPECTED)
    describe(name, () => {
      const text = draft(name);

      it("opens with the draft notice, then the review checklist", () => {
        const notice = text.indexOf(
          "> **Draft for owner and lawyer review. Not published. Not legal advice.**",
        );
        expect(notice).toBeGreaterThan(0);
        expect(headings(text)[0]).toBe("Review checklist");
        expect(text.indexOf("## Review checklist")).toBeGreaterThan(notice);
        expect(text).toMatch(/## Review checklist\n\n- \[ \] /);
        expect(text).toContain("- [ ] Remove this checklist and the draft notice above.");
      });

      it("makes no claim to be legal advice", () => {
        expect(text).toContain("Not legal advice.");
        expect(flat(text)).toContain("It makes no claim to be legally sufficient.");
      });

      it("keeps placeholders for the owner's decisions", () => {
        expect(text).toMatch(/\[PLACEHOLDER: [^\]]+\]/);
        expect(text).toContain("Last updated: [PLACEHOLDER: publication date]");
      });

      it("names the entity one way only", () => {
        expect(text).toContain(ENTITY);
        for (const wrong of WRONG_ENTITY) expect(text).not.toMatch(wrong);
      });

      it("carries a title, a description and the file contract", () => {
        expect(text).toMatch(/^---\ntitle: "[^"]+"\ndescription: "[^"]+"\nicon: "[^"]+"\n---\n/);
        expect(text).toContain("{/* Stackra file contract: Purpose: DRAFT ");
      });
    });

  it("labels Pro as early access by agreement", () => {
    expect(draft("pro-licence-summary")).toContain("**early access by agreement**");
    expect(draft("pro-licence-summary")).toContain("**This page is a summary, not the licence.**");
  });

  it("keeps the no-telemetry statement in the privacy notice", () => {
    const privacy = draft("privacy");
    expect(headings(privacy)).toContain("Stackra software sends us nothing");
    expect(flat(privacy)).toContain('They have no telemetry and no "call home".');
  });

  it("keeps the report routes of SECURITY.md in the disclosure policy", () => {
    const security = readFileSync(join(ROOT, "SECURITY.md"), "utf8");
    const policy = draft("vulnerability-disclosure");
    expect(security).toContain("security@figentra.com");
    expect(security).toContain("private vulnerability reporting");
    expect(flat(security)).toContain("within three business days");
    expect(policy).toContain("`security@figentra.com`");
    expect(flat(policy)).toContain("(private vulnerability reporting)");
    expect(flat(policy)).toContain("within three business days");
  });
});
