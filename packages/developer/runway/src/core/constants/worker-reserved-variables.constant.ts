/**
 * Stackra file contract:
 * Purpose: `WORKER_RESERVED_VARIABLES`, the binding names a deployed Worker must never be given as a plain var or a
 *          secret: `STACKRA_WORKER_PLATFORM`, which `@stackra/app/worker` reads to treat an isolate as a developer
 *          machine (`local`) or a test run (`test`), and `STACKRA_WORKER_DEV_RUN`, which marks the local `stackra dev`
 *          run whose boot seeds the dev owner (`workerDevRun`, STA-3793), and `STACKRA_DEV_ISSUER_KEYS`, the dev issuer's
 *          public key set that turns dev sign-in on (STA-3978, audit F9). Only a local tool
 *          (`wrangler dev`, the `worker` test tier) sets them; a deployed Worker given one would read as a developer
 *          machine or a dev run, so the fail-closed environment rule, the dev sign-in keys refusal (ADR 0206, amendment
 *          of 2026-11-26) and the dev-only seeding could be bypassed through configuration.
 * Boundary: data only. `CLOUDFLARE_WORKERS_SETTINGS_SCHEMA` refuses a member whose `vars` or `secrets` name one, so no
 *           deploy can ship it; runway never renders it itself. The name is repeated here, not imported, because runway
 *           does not depend on the runtime package (the app's `WORKER_PLATFORM.variable` and `WORKER_DEV_RUN.variable`
 *           hold the same strings).
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 2); ADR 0296 (the environment comes from the runtime only); ADR 0206;
 *                     STA-3793; STA-3978.
 */

/** The names a deployed Worker's vars and secrets may not use. */
export const WORKER_RESERVED_VARIABLES: readonly string[] = Object.freeze([
  "STACKRA_WORKER_PLATFORM",
  // the local stackra dev run's marker (STA-3793): only `stackra dev` writes it, into the local `.dev.vars`
  "STACKRA_WORKER_DEV_RUN",
  // the dev issuer's key set: with it a deployed Worker would take tokens the developer's own key signs (STA-3978)
  "STACKRA_DEV_ISSUER_KEYS",
]);
