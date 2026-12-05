/**
 * Stackra file contract:
 * Purpose: `GeneratorGenResult`, how the `stackra gen` run after a generator's writes ended: its exit code, its output
 *          (the tail, where the refusals are) and each refusal or warning code it printed with the published
 *          catalogue's explanation (summary, cause, fix, docs).
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-3294 question 7 (return gen's result, refusals explained from the catalogue); question 8
 *                     (the published refusal catalogue).
 */

/** The gen run after a generator wrote its files. */
export type GeneratorGenResult = {
  /** The exit code; 0 is a clean member. */
  readonly exitCode: number;

  /** What gen printed, cut to its last 20 000 characters. */
  readonly output: string;

  /** Each code gen printed, once, in order, with its explanation from the catalogue. */
  readonly codes: readonly { readonly code: string; readonly explanation: string }[];
};
