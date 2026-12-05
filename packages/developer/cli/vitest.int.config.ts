/**
 * Stackra file contract:
 * Purpose: the integration tier of @stackra/cli: this member's own vitest config narrowed by `intTier` to the
 *          `.int.test.ts` files, such as the run of gen, tsc and tsdown on a freshly scaffolded package (lesson L156).
 * Boundary: test configuration only; `pnpm turbo run test:int` runs it through the `test:int` script. The tests here
 *           need no Docker.
 * Runtime: node
 * Governing contract: ADR 0182 (test tiers); lesson L156.
 */
import { intTier } from "@stackra/vitest-config/int";

import config from "./vitest.config";

export default intTier(config);
