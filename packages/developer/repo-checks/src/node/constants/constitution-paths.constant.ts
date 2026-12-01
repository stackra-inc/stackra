/**
 * Stackra file contract:
 * Purpose: `CONSTITUTION_PATHS`: where the docs laws live (`source`, one `.mdx` per law, `index.mdx` first) and the
 *          one file the `flow-*` skills read (`output`, `.agents/constitution.md`; `.flow/` left with Figentra Flow,
 *          STA-2941).
 * Boundary: data only.
 * Runtime: node
 * Governing contract: ADR 0510; STA-2098 (H6: moved from core's agents-sync script); STA-2941.
 */

/** The constitution's sources and its rendered file, repository-relative. */
export const CONSTITUTION_PATHS = Object.freeze({
  source: "apps/docs/src/docs/constitution",
  output: ".agents/constitution.md",
});
