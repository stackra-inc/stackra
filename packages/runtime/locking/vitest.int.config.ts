/**
 * Stackra file contract:
 * Purpose: the integration tier of @stackra/locking: this member's own vitest config narrowed by `intTier` to the
 *          `.int.test.ts` files, which run its Valkey driver on a Testcontainers Valkey (`useValkey()`) and its
 *          Postgres driver on a Testcontainers Postgres (`usePostgres()`), so Docker is needed. Both also run the
 *          shared lock conformance suite on those real stores.
 * Boundary: test configuration only; `pnpm turbo run test:int` runs it through the `test:int` script.
 * Runtime: node
 * Governing contract: ADR 0182 (test tiers); ADR 0149; ADR 0542 (conformance plan); STA-1570; STA-2802.
 */
import { intTier } from "@stackra/vitest-config/int";

import config from "./vitest.config";

export default intTier(config);
