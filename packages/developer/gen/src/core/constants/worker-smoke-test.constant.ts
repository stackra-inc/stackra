/**
 * Stackra file contract:
 * Purpose: `WORKER_SMOKE_TEST`, where gen writes the worker smoke test of a service an environment sends to Cloudflare
 *          Workers, relative to the member root; its `.worker.test.ts` infix puts it in the `worker` tier.
 * Boundary: data only.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 11); ADR 0182 (test tiers).
 */

/** Where the smoke test goes, relative to the member root. */
export const WORKER_SMOKE_TEST = ".stackra/tests/worker-smoke.worker.test.ts";
