/**
 * Stackra file contract:
 * Purpose: `contractHeader(contract)`, the Stackra file contract block that opens every TypeScript file a generator
 *          writes (Purpose, Boundary, Runtime, Governing contract), each field wrapped to 120 columns with its
 *          continuation lines aligned after the label, as the repository's own files are.
 * Boundary: pure; the caller passes text that holds no `*`, so the block cannot close early.
 * Runtime: node
 * Governing contract: ADR 0007 (every file opens with its contract); STA-3294 question 7.
 */
import { wrapText } from "#node/functions/wrap-text.function";

/** The widest a header line may be, as in the repository's own headers. */
const WIDTH = 120;

/** One field's lines: the label on the first, the continuation lines aligned after it. */
const field = (label: string, text: string): string[] =>
  wrapText(text, ` * ${label}: `, ` * ${" ".repeat(label.length + 2)}`, WIDTH);

/**
 * The header block, without a trailing newline.
 *
 * @param contract - the four fields.
 * @example
 * contractHeader({ purpose: "`Note`.", boundary: "data only.", runtime: "node", contract: "ADR 0294." });
 */
export function contractHeader(contract: {
  readonly purpose: string;
  readonly boundary: string;
  readonly runtime: string;
  readonly contract: string;
}): string {
  return [
    "/**",
    " * Stackra file contract:",
    ...field("Purpose", contract.purpose),
    ...field("Boundary", contract.boundary),
    ...field("Runtime", contract.runtime),
    ...field("Governing contract", contract.contract),
    " */",
  ].join("\n");
}
