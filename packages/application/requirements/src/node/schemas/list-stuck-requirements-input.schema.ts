/**
 * Stackra file contract:
 * Purpose: `ListStuckRequirementsInput`, the input of `requirements.requirement.stuck@1`: an optional reason to filter the staff queue by.
 * Boundary: a shape class in its own file. It registers its schema when the module loads (STA-339 replaces
 *           the registration).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 4, 13 and 26); ADR 0305 (one declaration per file); STA-3735.
 */
import { Enum } from "@stackra/contracts";
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

import { StuckReason } from "#contracts/enums/stuck-reason.enum";

/**
 * A query-string filter.
 *
 * @example
 * ListStuckRequirementsInput.create({ reason: "support_requested" });
 */
export class ListStuckRequirementsInput extends Schema {
  /** Only cases of this reason; null for all. */
  reason: StuckReason | null = null;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    ListStuckRequirementsInput,
    z.object({ reason: z.enum(Enum.values(StuckReason)).nullable().default(null) }),
  ],
]);
