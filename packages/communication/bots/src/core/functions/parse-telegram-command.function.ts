/**
 * Stackra file contract:
 * Purpose: `parseTelegramCommand`, a message text read as a bot command: `/start abc` and `/start@AcmeBot abc` both
 *          give `{ command: "start", args: "abc" }`.
 * Boundary: a pure function. A text that does not start with `/` and a command name outside Telegram's rule
 *           (1 to 32 of `a-z`, `0-9`, `_`) give `null`; the name is lower-cased, the arguments are trimmed.
 * Runtime: isomorphic
 * Governing contract: STA-3700; https://core.telegram.org/bots/features#commands
 */

/** `/name`, an optional `@BotName`, then the arguments. */
const COMMAND = /^\/([A-Za-z0-9_]{1,32})(?:@[A-Za-z0-9_]{1,64})?(?:\s+([\s\S]*))?$/u;

/**
 * The command in `text`, or null.
 *
 * @example
 * parseTelegramCommand("/start@AcmeBot  xyz "); // { command: "start", args: "xyz" }
 */
export function parseTelegramCommand(
  text: string | undefined,
): { readonly command: string; readonly args: string } | null {
  const match = COMMAND.exec((text ?? "").trim());
  if (match === null) return null;
  return { command: (match[1] ?? "").toLowerCase(), args: (match[2] ?? "").trim() };
}
