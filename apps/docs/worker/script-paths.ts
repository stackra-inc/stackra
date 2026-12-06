/**
 * Stackra file contract:
 * Purpose: `SCRIPT_PATHS`, the paths the `stackra-docs` Worker script answers itself: the version route for the deploy
 *          smoke (ADR 0536), the RFC 9116 contact file and its legacy path (launch checklist A31). Every other path is
 *          the static site.
 * Boundary: one constant. wrangler.jsonc `assets.run_worker_first` must list exactly these paths, or a path the
 *           script answers never reaches it in production; the Worker test holds the two lists equal.
 * Runtime: worker
 * Governing contract: ADR 0514 (the docs Worker); ADR 0536; RFC 9116; launch checklist item A31.
 */

/** The paths the script answers; the same list as wrangler `assets.run_worker_first`. */
export const SCRIPT_PATHS: ReadonlySet<string> = new Set([
  "/-/version",
  "/.well-known/security.txt",
  "/security.txt",
]);
