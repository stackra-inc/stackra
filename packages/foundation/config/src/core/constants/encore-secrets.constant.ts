/**
 * Stackra file contract:
 * Purpose: `ENCORE_SECRETS`, the process-wide slot the generated Encore secrets file fills: each `@Secret` name the
 *          service declares, to the reader of the Encore secret behind it.
 * Boundary: module state, written only through `provideEncoreSecrets` and read only by `EncoreSecretStoreDriver`;
 *           never exported from an entry. It holds readers, never a value: a value is read on each `get`.
 * Runtime: isomorphic
 * Governing contract: ADR 0173 (nobody reads a value; secrets by name); ADR 0124 (Encore is generated); STA-2935.
 */

/** The provided readers, by `@Secret` name; empty until the generated `secrets.ts` runs. */
export const ENCORE_SECRETS: { readers: ReadonlyMap<string, () => string> } = {
  readers: new Map(),
};
