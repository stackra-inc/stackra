/**
 * Stackra file contract:
 * Purpose: `SCAFFOLD_PRINT_WIDTH`, the column width the files `stackra new` writes are laid out for: the `printWidth`
 *          of the starter's `.oxfmtrc.jsonc` (stackra-template), which also wraps Markdown prose at that width
 *          (`proseWrap: "always"`). A member written at this width passes the app's own `oxfmt --check .` before
 *          anyone runs the formatter (STA-2869).
 * Boundary: data only. The formatter test of the templates (`scaffold-output-format.test.ts`) formats every written
 *           file with oxfmt at this width, so a starter that changes its width fails there until this follows it.
 * Runtime: node
 * Governing contract: ADR 0007 (docblocks and prose wrap at the same width); STA-2869.
 */

/** The column width of the files `stackra new` writes: the starter's oxfmt `printWidth`. */
export const SCAFFOLD_PRINT_WIDTH = 100;
