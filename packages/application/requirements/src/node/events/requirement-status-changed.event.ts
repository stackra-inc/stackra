/**
 * Stackra file contract:
 * Purpose: `RequirementStatusChanged`, a scope's requirement moved from one status to another. Leaves through the
 *          host's outbox as `requirements.requirement.status_changed.v1`, for the member's activity feed, analytics,
 *          and Notify (a requirement done, a store wait begun).
 * Boundary: an integration event at version 1, recorded on the `RequirementState` row by `RequirementStateService` on
 *           every status change. It carries ids and statuses only. It registers its schema when the module loads
 *           (STA-339 replaces the registration).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 5, 16 and 20); ADR 0141 (names and envelope); ADR 0078 (outbox); STA-3735.
 */
import { Enum } from "@stackra/contracts";
import { IntegrationEvent } from "@stackra/events";
import { registerSchemas } from "@stackra/validation";
import { z } from "zod";

import { RequirementStatus } from "#contracts/enums/requirement-status.enum";

/**
 * One event per change.
 *
 * @example
 * state.record(RequirementStatusChanged.create({ requirementId, from: "in_progress", to: "done", at }));
 */
export class RequirementStatusChanged extends IntegrationEvent({
  name: "requirement.status_changed",
}) {
  /** The catalogue id. */
  requirementId!: string;

  /** The status before. */
  from!: RequirementStatus;

  /** The status after. */
  to!: RequirementStatus;

  /** When it changed (ISO 8601). */
  at!: string;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    RequirementStatusChanged,
    z.object({
      requirementId: z.string(),
      from: z.enum(Enum.values(RequirementStatus)),
      to: z.enum(Enum.values(RequirementStatus)),
      at: z.string(),
    }),
  ],
]);
