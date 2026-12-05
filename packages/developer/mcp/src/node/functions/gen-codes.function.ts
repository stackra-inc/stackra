/**
 * Stackra file contract:
 * Purpose: `genCodes(output)`, the refusal and warning codes a `stackra gen` run printed, each once, in the order they
 *          first appear: gen writes each finding as `<file>:<line>:<column> <severity> <code> <subject>: …`, so the
 *          word after the severity is the code.
 * Boundary: pure; reads text only.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 26: refusals print their fix); STA-3294 questions 7 and 8.
 */

/** A finding line: the severity word, then the snake_case code. */
const FINDING = /\s(?:error|refusal|staged|warning)\s([a-z][a-z0-9]*(?:_[a-z0-9]+)+)\s/g;

/**
 * The codes.
 *
 * @example
 * genCodes("src/a.ts:1:1 error empty_module A: …\n  fix: …"); // ["empty_module"]
 */
export function genCodes(output: string): string[] {
  return [...new Set([...` ${output}`.matchAll(FINDING)].map((match) => match[1] ?? ""))];
}
