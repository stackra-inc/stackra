/**
 * Stackra file contract:
 * Purpose: `publisherCovers`: whether a trusted publisher may publish one package name (STA-3976 F3). The identity of
 *          the workflow is `matchPublisher`'s; this is the second half of the rule: the row's `names` list.
 * Boundary: pure. Fails closed: a `names` value that is not a JSON array of strings, an empty list, or a pattern that
 *           is not inside the row's own scope covers nothing, so a mistyped row can never widen what it may publish.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 6, as amended 2026-12-09); migrations/0022_publisher_names.sql.
 */
import type { PublisherRow } from "#src/interfaces/publisher-row.interface";

/** The patterns of a row, or none when `names` is not a JSON array of strings. */
function patternsOf(row: Pick<PublisherRow, "names">): string[] {
  try {
    const list: unknown = JSON.parse(row.names);
    return Array.isArray(list) && list.every((entry) => typeof entry === "string") ? list : [];
  } catch {
    return [];
  }
}

/** Whether one pattern covers `name`: an exact name, or a prefix that ends in `*`. */
function covers(pattern: string, name: string): boolean {
  if (!pattern.endsWith("*")) return pattern === name;
  const prefix = pattern.slice(0, -1);
  // `@scope/*` has the prefix `@scope/`; a bare `*` (prefix "") is refused by the scope check of the caller.
  return prefix !== "" && name.startsWith(prefix) && name.length > prefix.length;
}

/**
 * Whether the trusted publisher `row` may publish `name`.
 *
 * Every pattern must sit inside the row's scope (`@scope/…`): a row of `@figentra` that names `@stackra/core` covers
 * nothing, whatever the pattern says.
 *
 * @param row - the publisher row the workflow matched.
 * @param name - the full package name, `@scope/bare`.
 * @example
 * publisherCovers({ scope: "@figentra", names: '["@figentra/os-*"]' }, "@figentra/os-console"); // true
 * publisherCovers({ scope: "@figentra", names: '["@figentra/os-*"]' }, "@figentra/pay-widget"); // false
 */
export function publisherCovers(row: Pick<PublisherRow, "scope" | "names">, name: string): boolean {
  const inScope = `${row.scope}/`;
  if (!name.startsWith(inScope)) return false;
  return patternsOf(row).some((pattern) => pattern.startsWith(inScope) && covers(pattern, name));
}
