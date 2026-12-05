/**
 * Stackra file contract:
 * Purpose: `AppMetadata`, the answers `stackra create` writes into a new app's root `package.json` and licence file:
 *          the description, the licence, the author and the repository, each optional (an absent or empty one keeps
 *          the starter's value or leaves the field out), the npm scope for `stackra.scope`, plus the copyright year a
 *          licence file carries.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-2877 plan items A22 and loop-1 step 9 (the questions of `create`), and A15.
 */

/** The package metadata answers. */
export type AppMetadata = {
  /** The app's package name, kebab-case; a bare GitHub handle's repository and the default copyright holder. */
  readonly name: string;

  /**
   * The app's npm scope, `@kebab`, written as `stackra.scope` so `stackra new` names new members under it (A15);
   * absent writes nothing.
   */
  readonly scope?: string;

  /** A one-line description; empty or absent keeps the starter's. */
  readonly description?: string;

  /** An SPDX id (`UNLICENSED`, `MIT`, `ISC`); absent keeps the starter's licence and licence file as they are. */
  readonly license?: string;

  /** The author, `Name <email> (url)`; empty or absent leaves the field out. */
  readonly author?: string;

  /** A GitHub handle, `owner/repo` or a git URL (`repositoryFields`); empty or absent leaves the fields out. */
  readonly repository?: string;

  /** The copyright year of a licence file. */
  readonly year: number;
};
