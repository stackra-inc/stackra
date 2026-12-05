/**
 * Stackra file contract:
 * Purpose: `refusalCodeOf(input)`, the one normalisation of a refusal code the local MCP's `refusal_explain` tool,
 *          `stackra://refusals/{code}` resource and `explain-refusal` prompt share: trimmed and lower-cased, and only
 *          when the result is a snake_case code of at most `REFUSAL_CODE_LIMIT` characters, so the three entry points
 *          match a code the same way.
 * Boundary: pure. Anything else (too long, other characters, not a string) is `undefined`, and callers never echo the
 *           raw input back: they print only a normalised code.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5); ADR 0231 (snake_case machine codes); STA-3294 question 8.
 */
import { REFUSAL_CODE_LIMIT } from "#node/constants/refusal-code-limit.constant";

/** A refusal code once normalised: lower-case snake_case. */
const CODE = /^[a-z][a-z0-9_]*$/;

/**
 * The normalised refusal code of `input`, or `undefined` when it is not one.
 *
 * @param input - what a client sent: a tool argument, a decoded URI segment or a prompt argument.
 * @returns the trimmed, lower-cased code, or `undefined`.
 * @example
 * refusalCodeOf(" Identity_Collision "); // "identity_collision"
 * refusalCodeOf("../etc"); // undefined
 */
export function refusalCodeOf(input: unknown): string | undefined {
  if (typeof input !== "string") return undefined;
  const code = input.trim().toLowerCase();
  return code.length <= REFUSAL_CODE_LIMIT && CODE.test(code) ? code : undefined;
}
