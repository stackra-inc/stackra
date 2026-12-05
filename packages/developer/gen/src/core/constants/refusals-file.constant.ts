/**
 * Stackra file contract:
 * Purpose: `REFUSALS_FILE`, the published refusal catalogue's file name: `refusals.json` at the root of
 *          `@stackra/gen`, listed in its `files` and exported as `@stackra/gen/refusals.json`, so a tool or an agent
 *          can read every code without importing the compiler.
 * Boundary: a constant. `stackra refusals` writes the file from `refusalDocument()`; `stackra validate --repository`
 *           fails when the committed file differs from it.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 22); STA-3294 question 8 (the published refusal catalogue).
 */

/** The published catalogue's file name, relative to the gen package root. */
export const REFUSALS_FILE = "refusals.json";
