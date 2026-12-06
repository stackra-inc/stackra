/**
 * Stackra file contract:
 * Purpose: `WORKER_RESERVED_VARIABLES`, the binding names a deployed Worker must never be given as a plain var or a
 *          secret: `STACKRA_WORKER_PLATFORM`, which `@stackra/app/worker` reads to treat an isolate as a developer
 *          machine (`local`) or a test run (`test`). Only a local tool (`wrangler dev`, the `worker` test tier) sets it;
 *          a deployed Worker given it would read as a developer machine, so the fail-closed environment rule and the
 *          dev sign-in keys refusal (ADR 0206, amendment of 2026-11-26) could be bypassed through configuration.
 * Boundary: data only. `CLOUDFLARE_WORKERS_SETTINGS_SCHEMA` refuses a member whose `vars` or `secrets` name one, so no
 *           deploy can ship it; runway never renders it itself. The name is repeated here, not imported, because runway
 *           does not depend on the runtime package (the app's `WORKER_PLATFORM.variable` holds the same string).
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 2); ADR 0296 (the environment comes from the runtime only); ADR 0206.
 */

/** The names a deployed Worker's vars and secrets may not use. */
export const WORKER_RESERVED_VARIABLES: readonly string[] = Object.freeze([
  "STACKRA_WORKER_PLATFORM",
]);
