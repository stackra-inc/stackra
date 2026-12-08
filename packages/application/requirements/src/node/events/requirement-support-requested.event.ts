/**
 * Stackra file contract:
 * Purpose: `RequirementSupportRequested`, a member asked support for help with a requirement. Leaves through the host's
 *          outbox as `requirements.requirement.support_requested.v1`, for the support desk and the staff inbox.
 * Boundary: an integration event at version 1, recorded on the `RequirementState` row by
 *           `ContactRequirementSupportAction` whatever `SupportDesk` driver runs, so the request is never lost. It
 *           carries the member's message (their own words, which they chose to send to support). It registers its
 *           schema when the module loads (STA-339 replaces the registration).
 * Runtime: node
 * Governing contract: ADR 0141; ADR 0078 (outbox); STA-3735 ("each requirement can open a support conversation").
 */
import { IntegrationEvent } from "@stackra/events";
import { registerSchemas } from "@stackra/validation";
import { z } from "zod";

/**
 * One event per request.
 *
 * @example
 * state.record(RequirementSupportRequested.create({ requirementId, conversationId, message, requestedBy }));
 */
export class RequirementSupportRequested extends IntegrationEvent({
  name: "requirement.support_requested",
}) {
  /** The catalogue id. */
  requirementId!: string;

  /** The conversation the desk opened (or reused). */
  conversationId!: string;

  /** The member's message. */
  message!: string;

  /** The public id of the person who asked. */
  requestedBy!: string;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    RequirementSupportRequested,
    z.object({
      requirementId: z.string(),
      conversationId: z.string(),
      message: z.string(),
      requestedBy: z.string(),
    }),
  ],
]);
