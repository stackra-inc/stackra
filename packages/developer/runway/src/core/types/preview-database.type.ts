/**
 * Stackra file contract:
 * Purpose: `PreviewDatabase`, how one pull request's preview gets its database, as `previewDatabaseOf` returns it: a
 *          fresh database filled from a seed-pack profile, or a named Neon branch of a parent database (referencing
 *          either a Neon project id directly or a Neon data cluster).
 * Boundary: type only; plain data, no secret (the branch's connection string is the brancher's answer, not this).
 * Runtime: isomorphic
 * Governing contract: ADR 0238 (decision 1), ADR 0190 (seed-pack profiles).
 */

/** A preview's database. */
export type PreviewDatabase =
  | {
      /** A fresh database the deploy migrates, then the seed pack fills. */
      readonly from: "seed-pack";
      /** The seed-pack profile loaded after `minimal`. */
      readonly profile: "minimal" | "demo" | "test";
    }
  | {
      /** A copy-on-write branch of the parent database. */
      readonly from: "branch";
      /** The branching service. */
      readonly provider: "neon";
      /** The Neon project id (or project name when resolved from a Neon cluster). */
      readonly project: string;
      /** The Neon data cluster key when resolved from a cluster file. */
      readonly cluster?: string;
      /** The branch it copies (`main`). */
      readonly parent: string;
      /** The preview's branch, `preview-<git branch>` in lower case, 63 characters at most. */
      readonly name: string;
    };
