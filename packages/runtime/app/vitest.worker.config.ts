/**
 * Stackra file contract:
 * Purpose: the `worker` tier of @stackra/app (ADR 0542 decisions 10 and 11): this member's own vitest config narrowed by
 *          `workerTier` to the `.worker.test.ts` files, which bundle a Worker with wrangler and run it on real workerd
 *          through Miniflare (the Workers target's end-to-end proof, `src/worker/__tests__/workers-e2e.worker.test.ts`).
 * Boundary: test configuration only; `pnpm turbo run test:worker` runs it through the `test:worker` script, with a
 *           Postgres named by `STACKRA_WORKER_TEST_DATABASE_URL` (or `TESTBED_POSTGRES_HOST`) and the packages built.
 * Runtime: node
 * Governing contract: ADR 0182 (test tiers); ADR 0542 (decisions 10 and 11).
 */
import { workerTier } from "@stackra/vitest-config/worker";

import config from "./vitest.config";

export default workerTier(config);
