/**
 * Stackra file contract:
 * Purpose: the integration tier of @stackra/filesystem: this member's own vitest config narrowed by `intTier` to the
 *          `.int.test.ts` files, which run against a real S3-compatible store (MinIO in CI) when its endpoint is set.
 * Boundary: test configuration only; `pnpm turbo run test:int` runs it through the `test:int` script. A file whose
 *           store is not configured skips itself, so the tier passes with nothing to reach.
 * Runtime: node
 * Governing contract: ADR 0182 (test tiers); ADR 0542 (conformance plan).
 */
import { intTier } from "@stackra/vitest-config/int";

import config from "./vitest.config";

export default intTier(config);
