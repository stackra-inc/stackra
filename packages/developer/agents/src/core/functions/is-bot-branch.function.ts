/**
 * Stackra file contract:
 * Purpose: `isBotBranch(branch)`, whether a branch is a bot's (a Renovate update, the changesets version PR): it has no
 *          spec and no tracker key, so neither the branch shape nor the tier floor applies to it (STA-2222).
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: STA-2222; STA-2941 (ported from Figentra Flow 0.11.0).
 */

/**
 * Whether it is.
 *
 * @param branch - the branch name.
 * @returns true for `renovate/…` and `changeset-release/main`.
 * @example
 * isBotBranch("renovate/zod-4.x"); // true
 */
export function isBotBranch(branch: string | undefined): boolean {
  return /^(renovate\/|changeset-release\/main$)/.test(branch ?? "");
}
