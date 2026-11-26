/**
 * Stackra file contract:
 * Purpose: `packumentKey`: the KV key of one packument form at one package revision.
 * Boundary: rendering and the KV cache only; read rules are the caller's.
 * Runtime: worker
 * Governing contract: ADR 0453 (decisions 3, 4, 8 and 9); STA-2154.
 */

/**
 * The KV key of one packument form at one package revision (`packages.rev`). A write bumps the revision, so it never
 * has to delete a revision key: readers move to a key no location has cached, and the old one expires. (A write still
 * drops the unversioned keys of the code before STA-2154 for a rollback: `forgetLegacyPackument`.)
 *
 * @example
 * packumentKey("@stackra/core", true, 7); // "packument:abbreviated:@stackra/core:7"
 */
export const packumentKey = (name: string, abbreviated: boolean, rev: number): string =>
  `packument:${abbreviated ? "abbreviated" : "full"}:${name}:${rev}`;
