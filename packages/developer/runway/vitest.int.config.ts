/**
 * Stackra file contract:
 * Purpose: the integration tier of @stackra/runway: this member's own vitest config narrowed by `intTier` to the
 *          `.int.test.ts` files: the Compose target's roles SQL and the build folder's migrator run against a real
 *          Postgres in a Testcontainers container (STA-3273, round 6).
 * Boundary: test configuration only; `pnpm turbo run test:int` runs it through the `test:int` script. Needs Docker,
 *           which only the integration task provides.
 * Runtime: node
 * Governing contract: ADR 0182 (test tiers); the 2026-12-04 loop 1 plan, step 10; STA-3273.
 */
import { intTier } from "@stackra/vitest-config/int";

import config from "./vitest.config";

export default intTier(config);
