/**
 * Stackra file contract:
 * Purpose: `AppCli`, the copy of `@stackra/cli` an app installed for itself: where the package sits, the file its
 *          `stackra` bin runs, and its version, so the launcher can hand the command line to it.
 * Boundary: type only; `findAppCli` builds it from the app's `node_modules`.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 item A45 (open problem a: the global launcher).
 */

/** An app's own installed CLI. */
export type AppCli = {
  /** The package folder (`<app>/node_modules/@stackra/cli`, a link pnpm made). */
  readonly root: string;

  /** The absolute path of the file its `stackra` bin runs. */
  readonly entry: string;

  /** Its version, from its `package.json`. */
  readonly version: string;
};
