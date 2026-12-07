/**
 * Stackra file contract:
 * Purpose: the `worker` tier of @stackra/identity (ADR 0542 decision 10): this member's own vitest config narrowed by
 *          `workerTier` to the `.worker.test.ts` files, which bundle a fixture Worker with wrangler and run it on real
 *          workerd through Miniflare (`src/node/__tests__/identity-drivers.worker.test.ts`: the `./node` drivers that
 *          list `worker` in `runtimes`, proven on workerd).
 * Boundary: test configuration only; `pnpm turbo run test:worker` runs it through the `test:worker` script, with the
 *           packages built (this package's `turbo.jsonc` makes the task depend on its own `build`). No Postgres.
 * Runtime: node
 * Governing contract: ADR 0182 (test tiers); ADR 0542 (decisions 5 and 10).
 */
import { workerTier } from "@stackra/vitest-config/worker";

import config from "./vitest.config";

export default workerTier(config);
