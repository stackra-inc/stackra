/**
 * Stackra file contract:
 * Purpose: `consoleAnnouncement(origin, code, terminal)`, the line `stackra dev` prints for a Stackra line's console:
 *          the sign-in URL with the one-time code when the output is a terminal, otherwise the bare origin and why no
 *          code is shown (redirected output may be a log file or a CI record, where a code must never land).
 * Boundary: pure; the caller prints it once.
 * Runtime: node
 * Governing contract: ADR 0515 (decisions 4 and 5).
 */
import { consoleSignInUrl } from "#node/dev-surface/functions/console-sign-in-url.function";

/**
 * The console line.
 *
 * @param code - the one-time code, or undefined when none was issued (`--tunnel`, or not `dev`).
 * @param terminal - whether standard output is a terminal.
 * @example
 * consoleAnnouncement("http://127.0.0.1:3710/", code, process.stdout.isTTY === true);
 */
export function consoleAnnouncement(
  origin: string,
  code: string | undefined,
  terminal: boolean,
): string {
  if (code === undefined)
    return `console: ${origin} (no sign-in link: --tunnel is on or this is not the dev environment)\n`;
  if (!terminal)
    return `console: ${origin} (the sign-in link is printed only to a terminal; run stackra dev in one)\n`;
  return `console: ${consoleSignInUrl(origin, code)} (signs you in once, within five minutes)\n`;
}
