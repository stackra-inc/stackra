/**
 * Stackra file contract:
 * Purpose: `WORKER_NODE_ENTRY_EXCEPTIONS`, the reviewed imports of a package's own `./node` module from its `src/worker/`
 *          files that `checkWorkerImports` lets through (ADR 0542 Enforcement), each keyed `<worker file> <specifier>`
 *          with the reason the imported module is safe in a Worker: it imports no `node:` module outside
 *          `WORKER_NODE_BUILTINS` and no other `./node` module that is not.
 * Boundary: data only; `checkWorkerImports` reads it. One entry per import, never a folder or a pattern, so a new
 *           import from a `./node` entry is still a finding until it is reviewed here. An entry is meant to go when
 *           its module moves to the package's core (the generated wiring then imports it from `.`).
 * Runtime: node
 * Governing contract: ADR 0542 (Enforcement; decision 5: what a Worker loads).
 */

/** Reviewed `./node` imports of `src/worker/` files, keyed `<worker file> <specifier>`, each with its reason. */
export const WORKER_NODE_ENTRY_EXCEPTIONS: Readonly<Record<string, string>> = Object.freeze({
  "packages/runtime/outbox/src/worker/functions/consume-event-batch.function.ts #node/services/inbox.service":
    "InboxService runs unchanged on Workers: it imports only @stackra/actions contracts, the container, contracts, versioning and outbox core, no node: module",
  "packages/runtime/outbox/src/worker/functions/relay-outbox.function.ts #node/services/outbox-relay.service":
    "OutboxRelayService (and the CrossAppFanOut it imports) run unchanged under the minute Cron Trigger: they import @stackra/actions, the container, contracts, errors, queue core and outbox core, no node: module",
  "packages/runtime/queue/src/worker/drivers/cloudflare-queues-queue.driver.ts #node/drivers/postgres-queue.driver":
    "the cloudflare_queues driver keeps jobs in the same queue.jobs rows through PostgresQueueDriver, which runs raw SQL on the Database port with zod and imports no node: module",
});
