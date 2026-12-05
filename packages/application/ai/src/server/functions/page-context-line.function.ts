/**
 * Stackra file contract:
 * Purpose: `pageContextLine(page)`, the one line the server puts before a prompt about the page the person is on: the
 *          app, the route and the records `resolvePageContext` kept (by public id), ended by a blank line; and
 *          `withoutPageContext(text)` taking it off again for the history.
 * Boundary: pure. Only what the re-check kept: ids the caller sent that their `Facts` lookup refused are never in it
 *           (ADR 0490 decision 5). No record field values: ids only, the model reads facts through tools.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 17); ADR 0490 (decision 5).
 */
import type { ResolvedPageContext } from "#core/types/resolved-page-context.type";
import { PAGE_CONTEXT_MARKER } from "#server/constants/page-context-marker.constant";

/**
 * The page line of `page`.
 *
 * @example
 * const text = `${pageContextLine(resolved)}${message.text}`;
 */
export function pageContextLine(
  page: Pick<ResolvedPageContext, "app" | "route" | "records">,
): string {
  const records = page.records.map((record) => record.id).join(", ");
  return `${PAGE_CONTEXT_MARKER}${page.app}${page.route}${records === "" ? "" : `; records: ${records}`}]\n\n`;
}
