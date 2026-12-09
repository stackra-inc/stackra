/**
 * Stackra file contract:
 * Purpose: `shellWordOf(value)`, one value as exactly one POSIX shell word: as it is when it holds only characters no
 *          shell reads specially, otherwise inside single quotes, each `'` in it written as `'\''`. A Compose deploy
 *          builds the command its host's shell runs over SSH from these words (STA-3273), so no argument is ever read
 *          as two, nor as an expansion, a redirection or a second command.
 * Boundary: pure; for POSIX shells (sh, dash, bash), the SSH user's login shell. Throws `RunwayUnresolvedError` for a
 *           NUL byte, which no shell word can hold.
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (decision 3); STA-3273.
 */
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";

/** Characters a POSIX shell reads as themselves anywhere in a word. */
const PLAIN = /^[\w%+,./:=@-]+$/;

/**
 * `value` as one shell word.
 *
 * @throws RunwayUnresolvedError when `value` holds a NUL byte.
 * @example
 * shellWordOf("compose.yaml"); // "compose.yaml"
 * shellWordOf("{{.Service}} {{.Status}}"); // "'{{.Service}} {{.Status}}'"
 * shellWordOf("it's"); // "'it'\\''s'"
 */
export function shellWordOf(value: string): string {
  if (value.includes("\0"))
    throw new RunwayUnresolvedError("a command argument holds a NUL byte, which no shell can pass");
  if (PLAIN.test(value)) return value;
  return `'${value.replaceAll("'", String.raw`'\''`)}'`;
}
