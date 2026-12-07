/**
 * Stackra file contract:
 * Purpose: the integration tier of @stackra/entitlements: this member's own vitest config narrowed by `intTier` to the
 *          `.int.test.ts` files, which run on a Testcontainers Postgres (`usePostgres()`), so Docker is needed.
 * Boundary: test configuration only; `pnpm turbo run test:int` runs it through the `test:int` script.
 * Runtime: node
 * Governing contract: ADR 0182 (test tiers); STA-1570; STA-3542.
 */
import { intTier } from "@stackra/vitest-config/int";

import config from "./vitest.config";

export default intTier(config);
