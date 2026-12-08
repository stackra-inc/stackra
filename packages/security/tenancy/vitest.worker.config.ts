/**
 * Stackra file contract:
 * Purpose: the `worker` tier of @stackra/tenancy (ADR 0542 decision 10): this member's own vitest config narrowed by
 *          `workerTier` to the `.worker.test.ts` files, which bundle a fixture Worker with wrangler and run it on real
 *          workerd through Miniflare (`src/node/__tests__/secret-key-provider.worker.test.ts`: the `secret` KeyProvider
 *          over a Secrets Store root key, ADR 0188 amendment of 2026-12-08).
 * Boundary: test configuration only; `pnpm turbo run test:worker` runs it through the `test:worker` script, with the
 *           packages built (this package's `turbo.jsonc` makes the task depend on its own `build`). No Postgres.
 * Runtime: node
 * Governing contract: ADR 0182 (test tiers); ADR 0542 (decisions 5 and 10); ADR 0188 (amendment of 2026-12-08).
 */
import { workerTier } from "@stackra/vitest-config/worker";

import config from "./vitest.config";

export default workerTier(config);
