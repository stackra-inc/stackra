/**
 * Stackra file contract:
 * Purpose: the integration tier of @stackra/data-maintenance: this member's own vitest config narrowed by `intTier` to the `.int.test.ts`
 *          files, among them the migration check gen writes into `.stackra/tests/migrations.int.test.ts` from this
 *          package's migrations (every up applies, reverts while a down exists, and applies again) on a real Postgres
 *          in a Testcontainers container, so Docker is needed.
 * Boundary: test configuration only; `pnpm turbo run test:int` runs it through the `test:int` script, and
 *           `stackra check`'s `tiers` phase requires that script of a package with its own migrations (STA-3278).
 * Runtime: node
 * Governing contract: ADR 0182 (test tiers); ADR 0159 (migrations).
 */
import { intTier } from "@stackra/vitest-config/int";

import config from "./vitest.config";

export default intTier(config);
