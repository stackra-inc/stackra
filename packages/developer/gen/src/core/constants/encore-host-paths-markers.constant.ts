/**
 * Stackra file contract:
 * Purpose: `ENCORE_HOST_PATHS_MARKERS`, the two comment lines (`begin`, `end`) that fence the block gen owns in
 *          the `compilerOptions.paths` of an existing Encore app's tsconfig.json: the `#` imports of every Stackra
 *          service member of that app, which Encore's parser resolves only through the app's root tsconfig `paths`.
 * Boundary: constants only; the text between the two lines is gen's, everything else in the file stays the host's.
 * Runtime: isomorphic
 * Governing contract: ADR 0091 (amendment of 2026-11-30: a member of an existing Encore app); STA-2932.
 */

/** The lines that open and close gen's block, without their indentation. */
export const ENCORE_HOST_PATHS_MARKERS = {
  /** The line that opens the block. */
  begin:
    "// stackra gen: the `#` imports of this Encore app's Stackra members (Encore's parser reads only these paths); do not edit to the end line",
  /** The line that closes the block. */
  end: "// stackra gen: end of the Stackra members' `#` imports",
} as const;
