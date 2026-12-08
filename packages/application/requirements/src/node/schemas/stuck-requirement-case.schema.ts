/**
 * Stackra file contract:
 * Purpose: `StuckRequirementCase`, one row of the staff queue as `requirements.requirement.stuck@1` returns it.
 * Boundary: a shape class in its own file, an item of `StuckRequirements.cases`. Ids, statuses and dates only. It
 *           registers its schema when the module loads (STA-339 replaces the registration).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 4, 13 and 26); ADR 0305 (one declaration per file); STA-3735.
 */
import { Enum } from "@stackra/contracts";
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

import { RequirementStatus } from "#contracts/enums/requirement-status.enum";
import { StuckReason } from "#contracts/enums/stuck-reason.enum";

/**
 * A member scope stuck on one requirement.
 *
 * @example
 * StuckRequirementCase.create({ scopeId, requirementId: "duns_number", status: "in_progress", reason: "waiting_on_member", since, supportConversationId: null });
 */
export class StuckRequirementCase extends Schema {
  /** The member's scope. */
  scopeId!: string;

  /** The catalogue id. */
  requirementId!: string;

  /** Where the member stands on it. */
  status!: RequirementStatus;

  /** Why it is in the queue. */
  reason!: StuckReason;

  /** Since when (ISO 8601). */
  since!: string;

  /** The open support conversation; null when none. */
  supportConversationId!: string | null;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    StuckRequirementCase,
    z.object({
      scopeId: z.string(),
      requirementId: z.string(),
      status: z.enum(Enum.values(RequirementStatus)),
      reason: z.enum(Enum.values(StuckReason)),
      since: z.string(),
      supportConversationId: z.string().nullable(),
    }),
  ],
]);
