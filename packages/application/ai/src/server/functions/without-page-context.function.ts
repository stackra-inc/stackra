/**
 * Stackra file contract:
 * Purpose: `withoutPageContext(text)`, a stored prompt without the page line the server put before it, so the history
 *          shows what the person typed.
 * Boundary: pure; a text that does not start with the line is returned as it is.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11 and 17).
 */
import { PAGE_CONTEXT_MARKER } from "#server/constants/page-context-marker.constant";

/**
 * `text` without its leading page line.
 *
 * @example
 * historyOf(messages, limit, withoutPageContext);
 */
export function withoutPageContext(text: string): string {
  if (!text.startsWith(PAGE_CONTEXT_MARKER)) return text;
  const end = text.indexOf("]\n\n");
  return end < 0 ? text : text.slice(end + 3);
}
