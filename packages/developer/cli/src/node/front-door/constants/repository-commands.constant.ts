/**
 * Stackra file contract:
 * Purpose: `REPOSITORY_COMMANDS`, the Stackra core repository's own checks (the any ratchet, the architecture map,
 *          the catalogue completeness, the constitution, the consumer gate, the package cycles, the doc standard, the
 *          duplicate exports, the duplication, the row-security declarations, the skill licences and the testbed).
 *          The root help page lists them only in the workspace that builds `@stackra/cli`.
 * Boundary: data only, by console name. `structure` is not here: `ROOT_HELP_GROUPS` places it under Project. Each
 *           command still runs by name anywhere, and `stackra help --all` lists it.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 item A45 (the front door); STA-2872 (the core repository's checks leave an
 *                     app's command list).
 */

/** The core repository's own checks. */
export const REPOSITORY_COMMANDS: ReadonlySet<string> = new Set([
  "any-ratchet",
  "architecture-map",
  "catalogue-completeness",
  "constitution",
  "consumer-gate",
  "cycles",
  "doc-standard",
  "duplicate-exports",
  "duplication",
  "error-ratchet",
  "row-security-declarations",
  "skill-licences",
  "testbed",
]);
