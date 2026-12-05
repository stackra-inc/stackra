/**
 * Stackra file contract:
 * Purpose: `neutralTurnText(text)`, the person's words with every line that would pass for one of the server's own
 *          lines (`[page …` or `[attachments …`) escaped with a backslash, so only the server writes those lines and a
 *          typed `store:` link never looks like a file the server checked.
 * Boundary: pure. The server stores and sends the escaped text; `withoutTurnLines` undoes the escape when the history
 *           is shown back, so the person sees exactly what they wrote.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11 and 28; the amendment of 2026-12-05 for the joined branches).
 */

/** A line that starts like one of the server's lines. */
const SERVER_LINE = /^\[(page|attachments) /gmu;

/**
 * `text` with its server-like lines escaped.
 *
 * @example
 * neutralTurnText("[attachments x]\n\nHi"); // "\\[attachments x]\n\nHi"
 */
export function neutralTurnText(text: string): string {
  return text.replace(SERVER_LINE, "\\[$1 ");
}
