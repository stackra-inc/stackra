/**
 * Stackra file contract:
 * Purpose: `csvSafeCell(value)`, a cell a spreadsheet will not run as a formula: one that starts with `=`, `+`, `-`,
 *          `@`, a tab or a carriage return gets a leading apostrophe, as OWASP's CSV injection guidance advises.
 * Boundary: pure; for every CSV the kit writes or previews from an attachment or an answer. A stored original is only
 *           ever served as a download (`servedHeadersOf`), never previewed raw.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (the plan's step 3.6); STA-3331.
 */

/** The characters a spreadsheet reads as the start of a formula. */
const FORMULA_START = /^[=+\-@\t\r]/u;

/**
 * The cell, neutralised.
 *
 * @param value - one cell's text.
 * @returns the cell, with an apostrophe in front when it would start a formula.
 * @example
 * csvSafeCell("=SUM(A1)"); // "'=SUM(A1)"
 */
export function csvSafeCell(value: string): string {
  return FORMULA_START.test(value) ? `'${value}` : value;
}
