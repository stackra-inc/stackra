/**
 * Stackra file contract:
 * Purpose: `withoutTurnLines(text)`, a stored prompt as the person wrote it: without the server's leading page line
 *          (`withoutPageContext`) and the attachments line after it (`attachmentsLine`).
 * Boundary: pure; strips only lines at the very start that begin with their markers and end with `]` and a blank line.
 *           The history a client receives goes through it, so neither line is shown back as the person's words.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11 and 28; the amendment of 2026-12-05 for the joined branches).
 */
import { ATTACHMENTS_MARKER } from "#server/constants/attachments-marker.constant";
import { withoutPageContext } from "#server/functions/without-page-context.function";

/**
 * `text` without its leading page and attachments lines.
 *
 * @example
 * historyOf(messages, limit, withoutTurnLines);
 */
export function withoutTurnLines(text: string): string {
  const rest = withoutPageContext(text);
  if (!rest.startsWith(ATTACHMENTS_MARKER)) return rest;
  const end = rest.indexOf("]\n\n");
  return end < 0 ? rest : rest.slice(end + 3);
}
