/**
 * Stackra file contract:
 * Purpose: the integration tier of @stackra/locking: this member's own vitest config narrowed by `intTier` to the
 *          `.int.test.ts` files, which run the shared lock conformance suite on the real stores: the `valkey` driver
 *          on a Valkey server in a Testcontainers container (Docker needed), and the `postgres` driver on the Postgres
 *          the testbed names (`TESTBED_POSTGRES_HOST`), skipped without it.
 * Boundary: test configuration only; `pnpm turbo run test:int` runs it through the `test:int` script.
 * Runtime: node
 * Governing contract: ADR 0182 (test tiers); ADR 0149; ADR 0542 (conformance plan).
 */
import { intTier } from "@stackra/vitest-config/int";

import config from "./vitest.config";

export default intTier(config);
