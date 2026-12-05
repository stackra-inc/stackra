/**
 * Stackra file contract:
 * Purpose: `csvSafeRows(rows)`, rows written as CSV for an export or a preview: each cell neutralised (`csvSafeCell`),
 *          quoted when it holds a comma, a quote or a line break (quotes doubled), rows joined by CRLF (RFC 4180).
 * Boundary: pure; the one CSV writer the kit's exports and previews use, so no cell reaches a spreadsheet as a formula.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (the plan's step 3.6); STA-3331.
 */
import { csvSafeCell } from "#contracts/functions/csv-safe-cell.function";

/** A cell, neutralised and quoted when it needs to be. */
const cellOf = (value: string): string => {
  const safe = csvSafeCell(value);
  return /[",\r\n]/u.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
};

/**
 * The rows as safe CSV.
 *
 * @param rows - the rows, each a list of cell texts.
 * @returns the CSV text.
 * @example
 * csvSafeRows([["Order"], ["=1+1"]]); // "Order\r\n'=1+1"
 */
export function csvSafeRows(rows: readonly (readonly string[])[]): string {
  return rows.map((row) => row.map(cellOf).join(",")).join("\r\n");
}
