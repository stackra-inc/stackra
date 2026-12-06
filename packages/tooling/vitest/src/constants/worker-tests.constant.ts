/**
 * Stackra file contract:
 * Purpose: `WORKER_TESTS`, the globs of the `worker` tier: `<subject>.worker.test.ts` in `__tests__/`, and the tests gen
 *          writes under `.stackra/tests/` (the worker smoke test of a service an environment sends to Cloudflare
 *          Workers). They run on real workerd through Miniflare (`startWorkerHarness`), never in the unit tier.
 * Boundary: data only; `workerTier` and `servicePreset` read it.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 10 and 11: the worker tier); ADR 0182 (decision 1: test tiers); ADR 0022.
 */

/** The worker tier, authored and generated. */
export const WORKER_TESTS = Object.freeze([
  "src/**/__tests__/**/*.worker.test.ts",
  ".stackra/tests/**/*.worker.test.ts",
]);
