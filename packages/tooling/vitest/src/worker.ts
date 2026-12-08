/**
 * Stackra file contract:
 * Purpose: the `./worker` entry: the `worker` test tier (ADR 0542). `workerTier`, which a member's
 *          `.stackra/vitest.worker.config.ts` wraps its own config in, and the `WORKER_TESTS` globs; `startWorkerHarness`
 *          and `workerHarnessFromBuild`, which start a Worker on real workerd through Miniflare and drive its `fetch`,
 *          `scheduled` and `queue` handlers; `workerTestDatabase` and `WORKER_TEST_ENV`, the Postgres a worker test
 *          runs against. `test:worker` runs `stackra test --tier worker`.
 * Boundary: re-exports only; it runs no tests itself. Miniflare is loaded at run time from the member or its wrangler,
 *           so this package adds no dependency.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 10 and 11); ADR 0182 (decision 1: test tiers).
 */
export { WORKER_TEST_ENV } from "./constants/worker-test-env.constant.ts";
export { WORKER_TESTS } from "./constants/worker-tests.constant.ts";
export { startWorkerHarness } from "./functions/start-worker-harness.function.ts";
export { workerHarnessFromBuild } from "./functions/worker-harness-from-build.function.ts";
export { workerTestDatabase } from "./functions/worker-test-database.function.ts";
export { workerTier } from "./functions/worker-tier.function.ts";
export type { WorkerHarnessMessage } from "./types/worker-harness-message.type.ts";
export type { WorkerHarnessOptions } from "./types/worker-harness-options.type.ts";
export type { WorkerHarnessQueueConsumer } from "./types/worker-harness-queue-consumer.type.ts";
export type { WorkerHarnessQueueOutcome } from "./types/worker-harness-queue-outcome.type.ts";
export type { WorkerHarnessScheduledOutcome } from "./types/worker-harness-scheduled-outcome.type.ts";
export type { WorkerHarnessStoreSecret } from "./types/worker-harness-store-secret.type.ts";
export type { WorkerHarness } from "./types/worker-harness.type.ts";
export type { WorkerTestDatabase } from "./types/worker-test-database.type.ts";
