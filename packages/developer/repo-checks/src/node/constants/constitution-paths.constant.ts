/**
 * Stackra file contract:
 * Purpose: `CONSTITUTION_PATHS`: where the docs laws live (`source`, one `.mdx` per law, `index.mdx` first) and the
 *          one file agents read it from (`output`, `.agents/constitution.md`; it moved out of `.flow/` in STA-2941, and
 *          Figentra Flow's skills that first read it are retired since 2026-12-04).
 * Boundary: data only.
 * Runtime: node
 * Governing contract: ADR 0510; STA-2098 (H6: moved from core's agents-sync script); STA-2941.
 */

/** The constitution's sources and its rendered file, repository-relative. */
export const CONSTITUTION_PATHS = Object.freeze({
  source: "apps/docs/src/docs/constitution",
  output: ".agents/constitution.md",
});
