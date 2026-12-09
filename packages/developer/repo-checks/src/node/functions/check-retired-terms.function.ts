/**
 * Stackra file contract:
 * Purpose: `checkRetiredTerms(files, termsText)`, the retired-terms lint (STA-3945, STA-3947): an Accepted ADR that names
 *          a retired term (Encore Cloud, Figentra Flow, the spec gate; `apps/docs/adr/retired-terms.yaml`) must carry a
 *          dated ruling note saying so ("Ruling note 2026-12-09"), and a user-doc page outside `adr/` may not name one
 *          except on a line that says it is retired, removed, replaced or no longer.
 * Boundary: pure; `files` are repository files and their texts, `termsText` the register or undefined when the repository
 *           keeps none (then nothing is checked). A Proposed, Deferred, Rejected or Superseded ADR is history and is not
 *           read; upgrade notes (`customers/upgrading/`) say what was removed and are not read either.
 * Runtime: node
 * Governing contract: ADR 0547; STA-3945; STA-3947.
 */
import { ADR_PAGE_PATH } from "#node/constants/adr-page-path.constant";
import { RULING_NOTE } from "#node/constants/ruling-note.constant";
import { USER_DOC_PAGE } from "#node/constants/user-doc-page.constant";
import { adrFrontmatterOf } from "#node/functions/adr-frontmatter-of.function";
import { adrStatusOf } from "#node/functions/adr-status-of.function";
import { descriptionOf } from "#node/functions/description-of.function";
import { readRetiredTerms } from "#node/functions/read-retired-terms.function";
import type { TextFile } from "#node/types/text-file.type";

/**
 * A line that says the term is retired, so naming it there is the retirement itself: the English words, and the
 * Arabic twin's "retired" (متقاعد), "removed" (أزيل, أُزيل) and "cancelled" (ملغى).
 */
const SAYS_RETIRED = /\b(?:retired|retire|removed|replaced|no longer)\b|متقاعد|[أا]ُ?زيل|ملغ/i;

/**
 * The retired-terms findings.
 *
 * @param files - repository files and their texts; ADR pages and user-doc pages are read, others are ignored.
 * @param termsText - `apps/docs/adr/retired-terms.yaml`, or undefined when the repository keeps none.
 * @example
 * checkRetiredTerms([], undefined); // []
 */
export function checkRetiredTerms(
  files: readonly TextFile[],
  termsText: string | undefined,
): string[] {
  if (termsText === undefined) return [];
  const { terms, problems } = readRetiredTerms(termsText);
  const findings = [...problems];
  for (const { path, text } of files) {
    if (ADR_PAGE_PATH.test(path)) {
      const stated = descriptionOf(text);
      const status = adrFrontmatterOf(text).status ?? adrStatusOf(stated ?? "")?.status;
      if (status !== "accepted" || RULING_NOTE.test(text)) continue;
      const hits = terms.filter(({ pattern }) => pattern.test(text));
      if (hits.length > 0)
        findings.push(
          `${path}: Accepted, but names ${hits.map(({ label }) => label).join(", ")} (retired) and carries no ruling note; add "Ruling note YYYY-MM-DD" saying what replaced it (pnpm adr:frontmatter --rulings --write)`,
        );
    } else if (USER_DOC_PAGE.test(path)) {
      text.split("\n").forEach((line, at) => {
        if (SAYS_RETIRED.test(line)) return;
        for (const { label, pattern } of terms)
          if (pattern.test(line))
            findings.push(
              `${path}:${at + 1}: names ${label}, which is retired; say what Stackra does today (Runway deploys services), or say plainly that it is retired`,
            );
      });
    }
  }
  return findings;
}
