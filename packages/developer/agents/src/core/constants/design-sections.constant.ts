/**
 * Stackra file contract:
 * Purpose: `DESIGN_SECTIONS`, the sections of a design, in order (a plan's `##`, a small spec's `### ` under Design).
 * Boundary: a frozen value.
 * Runtime: isomorphic
 * Governing contract: ADR 0502 (decision 7); STA-2941 (ported from Figentra Flow 0.11.0).
 */

/** Each is a heading with something under it ("none" when it does not apply). */
export const DESIGN_SECTIONS: readonly string[] = Object.freeze([
  "Architecture overview",
  "Components and responsibilities",
  "Files and folders",
  "Data models and migrations",
  "Contracts",
  "Error handling",
  "Security and tenancy",
  "Testing strategy",
  "Rollout",
]);
