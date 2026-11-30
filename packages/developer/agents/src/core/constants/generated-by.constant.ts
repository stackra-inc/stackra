/**
 * Stackra file contract:
 * Purpose: `GENERATED_BY`, the command every generated agent file names as its writer (`stackra agents sync`), in the
 *          marker that also tells sync a file is its own to rewrite.
 * Boundary: a frozen value.
 * Runtime: isomorphic
 * Governing contract: ADR 0282 (decision 10); STA-2941.
 */

/** The command named as every generated file's writer. */
export const GENERATED_BY = "stackra agents sync";
