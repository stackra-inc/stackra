/**
 * Stackra file contract:
 * Purpose: `SERVICE_WIRING_PACKAGES`, the `@stackra/*` packages the files gen writes for every service import beyond
 *          the three the server entry, the Encore app and `stackra.config.ts` name (`@stackra/app`,
 *          `@stackra/container`, `@stackra/contracts`), so `stackra gen` passes in a service fresh from
 *          `stackra new service` instead of refusing it with `generated_dependency_missing` (R1 of the 0.34.0 CLI test
 *          matrix, STA-3471).
 * Boundary: data only. Gen keeps no static list to read this from: what the wiring imports follows the declared
 *           packages' manifests and the root runway's defaults, so the list is what gen asked for, layer by layer,
 *           in a service of a created app. `service-template-gen.function.test.ts` runs gen over the template, so a
 *           package gen stops or starts needing shows there.
 * Runtime: node
 * Governing contract: ADR 0003 (each member declares what it imports); ADR 0294 (decision 10); STA-1296; STA-3462;
 *                     STA-3471.
 */

/**
 * The packages, sorted, each with the generated file that needs it:
 * - `@stackra/actions`: the query cache evictor gen binds with `@stackra/cache` (`SERVER_CONTRIBUTIONS`) and the
 *   action pipeline's ports (`pipelinePorts`).
 * - `@stackra/cache`: the cache driver table and the cache health indicator of `/readyz`.
 * - `@stackra/config`: the config classes and the secret store driver table the app's manifest wires from.
 * - `@stackra/console`: the console entry (`.stackra/entry/console.ts`) for the hosted packages' commands.
 * - `@stackra/database`: the Postgres stores the root runway's defaults select (`actions.stores`), the queue's
 *   Postgres driver and the database health indicator.
 * - `@stackra/events`: the event bus and the audit trail's outbox driver the actions' manifest wires from.
 * - `@stackra/queue`: the job dispatcher, the queue worker boot service and the queue health indicator.
 * - `@stackra/storage`: the cache's `storage` driver.
 */
export const SERVICE_WIRING_PACKAGES: readonly string[] = Object.freeze([
  "@stackra/actions",
  "@stackra/cache",
  "@stackra/config",
  "@stackra/console",
  "@stackra/database",
  "@stackra/events",
  "@stackra/queue",
  "@stackra/storage",
]);
