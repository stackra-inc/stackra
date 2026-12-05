/**
 * Stackra file contract:
 * Purpose: `genCodes(output)`, the refusal and warning codes a `stackra gen` run printed, each once, in the order they
 *          first appear: gen writes each finding as `<file>:<line>:<column> <severity> <code> <subject>: …`, so the
 *          word after the severity is the code, normalised by the catalogue's own `refusalCodeOf` (lower-case
 *          snake_case, at most 64 characters), the same check `refusal_explain` applies.
 * Boundary: pure; reads text only. A word that is not a code by that check is left out.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 26: refusals print their fix); STA-3294 questions 7 and 8.
 */
import { refusalCodeOf } from "#node/functions/refusal-code-of.function";

/** A finding line: the severity word, then the snake_case code. */
const FINDING = /\s(?:error|refusal|staged|warning)\s([a-z][a-z0-9]*(?:_[a-z0-9]+)+)\s/g;

/**
 * Lists the codes gen printed in `output`, each once, in order.
 *
 * @example
 * genCodes("src/a.ts:1:1 error empty_module A: …\n  fix: …"); // ["empty_module"]
 */
export function genCodes(output: string): string[] {
  const codes = [...` ${output}`.matchAll(FINDING)].map((match) => refusalCodeOf(match[1]));
  return [...new Set(codes.filter((code): code is string => code !== undefined))];
}
