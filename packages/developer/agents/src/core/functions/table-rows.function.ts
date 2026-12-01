/**
 * Stackra file contract:
 * Purpose: `tableRows(text)`, a Markdown table's body rows as trimmed cells: every `|` line but the header and the
 *          rule lines.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0120 (plan Constitution Check, deploy modes); STA-2941 (ported from Figentra Flow 0.11.0).
 */

/**
 * The table's body rows as trimmed cells.
 *
 * @param text - the section holding the table, or undefined.
 * @example
 * tableRows("| Law | Result |\n|---|---|\n| L1 | PASS |"); // [["L1", "PASS"]]
 */
export function tableRows(text: string | undefined): string[][] {
  return (text ?? "")
    .split("\n")
    .filter((l) => l.startsWith("|") && !/^\|\s*-/.test(l))
    .slice(1)
    .map((l) =>
      l
        .split("|")
        .slice(1, -1)
        .map((c) => c.trim()),
    );
}
