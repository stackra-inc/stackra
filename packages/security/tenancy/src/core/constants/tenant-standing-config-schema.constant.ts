/**
 * Stackra file contract:
 * Purpose: `TENANT_STANDING_CONFIG_SCHEMA`, the zod schema this package ships for `TenantStandingConfig` (exported as
 *          `TenantStandingConfig$`): what a suspended and a closed tenant are blocked from, and the API areas the check
 *          leaves alone.
 * Boundary: the stand-in for what gen writes for this package (STA-339). Every field has a default (a suspended tenant
 *           may still read, a closed one nothing, the platform area is left alone), so `.parse({})` gives the full
 *           defaults, and there is no object-level refinement, so a member's generated schema can `.extend` it.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26); ADR 0138 (as amended); STA-3545.
 */
import { ApiArea, Enum } from "@stackra/contracts";
import { z } from "zod";

import { StandingBlock } from "#core/enums/standing-block.enum";

/** What one standing blocks. */
const BLOCK = z.enum(Enum.values(StandingBlock));

/** The shipped `TenantStandingConfig$`. */
export const TENANT_STANDING_CONFIG_SCHEMA = z.object({
  suspended: BLOCK.default(StandingBlock.Actions),
  closed: BLOCK.default(StandingBlock.Everything),
  exemptAreas: z.array(z.enum(Enum.values(ApiArea))).default(() => [ApiArea.Platform]),
});
