/**
 * Stackra file contract:
 * Purpose: `checkAdrFrontmatter(files)`, the machine-readable ADR status (STA-3943): every ADR page states
 *          `status` (proposed, accepted, deferred, rejected or superseded) in its frontmatter and the status agrees with
 *          the description's leading status word; a superseded page names `supersededBy`, and only a superseded page
 *          does; every number in `supersedes` and `supersededBy` is another ADR page; and the two sides agree (A is in
 *          B's `supersedes` exactly when B is in A's `supersededBy`, and the page that is replaced is superseded).
 * Boundary: pure; `files` are repository files and their texts (only ADR pages are read). A repository without ADR pages
 *           is not checked. The index and the register are `checkAdrIndex`'s, and read the same status.
 * Runtime: node
 * Governing contract: ADR template (apps/docs/src/docs/adr/template.mdx); ADR 0547; STA-3943.
 */
import { ADR_PAGE_PATH } from "#node/constants/adr-page-path.constant";
import { ADR_STATUSES } from "#node/constants/adr-statuses.constant";
import { adrFrontmatterOf } from "#node/functions/adr-frontmatter-of.function";
import { adrStatusOf } from "#node/functions/adr-status-of.function";
import { descriptionOf } from "#node/functions/description-of.function";
import type { TextFile } from "#node/types/text-file.type";

/** An ADR number as a frontmatter list holds it. */
const NUMBER = /^\d{4}$/;

/**
 * The ADR frontmatter findings.
 *
 * @param files - repository files and their texts; those that are not ADR pages are ignored.
 * @example
 * checkAdrFrontmatter([
 *   { path: "apps/docs/src/docs/adr/0001-a.mdx", text: '---\ndescription: "Accepted · 2026-10-19"\nstatus: accepted\n---\n' },
 * ]); // []
 */
export function checkAdrFrontmatter(files: readonly TextFile[]): string[] {
  const pages = files.flatMap(({ path, text }) => {
    const match = ADR_PAGE_PATH.exec(path);
    if (!match) return [];
    const stated = descriptionOf(text);
    return [
      {
        path,
        number: match[1] ?? "",
        front: adrFrontmatterOf(text),
        described: stated === undefined ? undefined : adrStatusOf(stated),
      },
    ];
  });
  if (pages.length === 0) return [];
  const byNumber = new Map(pages.map((page) => [page.number, page]));
  const findings: string[] = [];
  for (const { path, number, front, described } of pages) {
    for (const problem of front.problems) findings.push(`${path}: ${problem}`);
    const { status, supersedes, supersededBy } = front;
    if (status === undefined) {
      findings.push(
        `${path}: no status in the frontmatter; add status: ${described?.status ?? "accepted"} (ADR template; pnpm adr:frontmatter --write backfills it)`,
      );
    } else if (!(ADR_STATUSES as readonly string[]).includes(status)) {
      findings.push(`${path}: status "${status}"; use one of ${ADR_STATUSES.join(", ")}`);
    } else if (described !== undefined && described.status !== status) {
      findings.push(
        `${path}: the frontmatter says status: ${status}, but the description opens with ${described.status}`,
      );
    }
    if (status === "superseded" && supersededBy.length === 0)
      findings.push(`${path}: superseded, but supersededBy names no ADR`);
    if (status !== undefined && status !== "superseded" && supersededBy.length > 0)
      findings.push(
        `${path}: supersededBy is set, but the status is ${status}; only a superseded ADR has one`,
      );
    if (described?.by !== undefined && !supersededBy.includes(described.by))
      findings.push(
        `${path}: the description says superseded by ${described.by}, but supersededBy does not list it`,
      );
    for (const [key, list] of [
      ["supersedes", supersedes],
      ["supersededBy", supersededBy],
    ] as const) {
      for (const target of list) {
        const other = byNumber.get(target);
        if (!NUMBER.test(target)) {
          findings.push(`${path}: ${key} holds "${target}", which is not a four-digit ADR number`);
        } else if (target === number) {
          findings.push(`${path}: ${key} names the ADR itself`);
        } else if (other === undefined) {
          findings.push(`${path}: ${key} names ADR ${target}, which has no page`);
        } else if (key === "supersedes" && !other.front.supersededBy.includes(number)) {
          findings.push(
            `${path}: supersedes ${target}, but ${other.path} does not list ${number} in supersededBy`,
          );
        } else if (key === "supersededBy" && !other.front.supersedes.includes(number)) {
          findings.push(
            `${path}: superseded by ${target}, but ${other.path} does not list ${number} in supersedes`,
          );
        }
      }
    }
  }
  return findings;
}
