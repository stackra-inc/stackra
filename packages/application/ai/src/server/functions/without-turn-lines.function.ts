/**
 * Stackra file contract:
 * Purpose: `withoutTurnLines(text)`, a stored prompt as the person wrote it: without the server's leading page line
 *          (`withoutPageContext`) and the attachments line after it (`attachmentsLine`), and with the escape
 *          `neutralTurnText` put on the person's own server-like lines undone.
 * Boundary: pure; strips only lines at the very start that begin with their markers and end with `]` and a blank line.
 *           The history a client receives goes through it, so neither line is shown back as the person's words, and a
 *           line the person typed is shown as typed.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11 and 28; the amendment of 2026-12-05 for the joined branches).
 */
import { ATTACHMENTS_MARKER } from "#server/constants/attachments-marker.constant";
import { withoutPageContext } from "#server/functions/without-page-context.function";

/** A server-like line the person typed, as `neutralTurnText` escaped it. */
const ESCAPED_LINE = /^\\\[(page|attachments) /gmu;

/**
 * `text` without its leading page and attachments lines.
 *
 * @example
 * historyOf(messages, limit, withoutTurnLines);
 */
export function withoutTurnLines(text: string): string {
  const rest = withoutPageContext(text);
  const end = rest.startsWith(ATTACHMENTS_MARKER) ? rest.indexOf("]\n\n") : -1;
  return (end < 0 ? rest : rest.slice(end + 3)).replace(ESCAPED_LINE, "[$1 ");
}
