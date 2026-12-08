/**
 * Stackra file contract:
 * Purpose: `RequirementReminderDue`, a member has been waiting on themselves on a requirement for longer than the
 *          reminder window. Leaves through the host's outbox as `requirements.requirement.reminder_due.v1`; Notify
 *          consumes it and reminds the scope's admins (in-app, mail, push, by their preferences).
 * Boundary: an integration event at version 1, recorded by `SendRequirementRemindersAction` at most once per window
 *           per requirement (the state's `remindedAt`). It carries the ids, the English and Arabic titles (so a
 *           consumer needs no catalogue; Notify picks the member's language) and how long the member has been quiet. It registers its schema when the
 *           module loads (STA-339 replaces the registration).
 * Runtime: node
 * Governing contract: ADR 0141; ADR 0078 (outbox); STA-3735 ("reminders go out through Notify when a member is
 *                     waiting on themselves").
 */
import { IntegrationEvent } from "@stackra/events";
import { Int, registerSchemas } from "@stackra/validation";
import { z } from "zod";

/**
 * One event per reminder.
 *
 * @example
 * state.record(RequirementReminderDue.create({ requirementId, titleEn, titleAr, idleDays: 4, link: "/requirements?item=duns_number" }));
 */
export class RequirementReminderDue extends IntegrationEvent({ name: "requirement.reminder_due" }) {
  /** Whole days since the member last touched it. */
  @Int({ min: 0 })
  idleDays!: number;

  /** The catalogue id. */
  requirementId!: string;

  /** Its English title. */
  titleEn!: string;

  /** Its Arabic title. */
  titleAr!: string;

  /** The console path that opens the requirement in the Requirements Center. */
  link!: string;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    RequirementReminderDue,
    z.object({
      requirementId: z.string(),
      titleEn: z.string(),
      titleAr: z.string(),
      idleDays: z.number().int().min(0),
      link: z.string(),
    }),
  ],
]);
