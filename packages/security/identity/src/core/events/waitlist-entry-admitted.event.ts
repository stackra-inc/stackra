/**
 * Stackra file contract:
 * Purpose: `WaitlistEntryAdmitted`, a waitlist entry was let in: an admin admitted it from the list, or invited an
 *          email directly. A notifications listener sends the person their "you can sign up now" message (STA-3546).
 * Boundary: an integration event (`waitlist_entry.admitted`, version 1); the identity module hosts it, so it leaves as
 *           `identity.waitlist_entry.admitted.v1`. Ids and times only: never the email. The listener loads the entry
 *           by its id in the entry's own tenant (or the platform) to address the message. Recorded once per entry,
 *           only when the status changes. It registers its schema when the module loads (STA-339 replaces the
 *           registration).
 * Runtime: isomorphic
 * Governing contract: ADR 0141 (integration events); ADR 0305 (rule 19); STA-3546.
 */
import type { PublicId } from "@stackra/contracts";
import { IntegrationEvent } from "@stackra/events";
import { publicId, registerSchemas } from "@stackra/validation";
import { z } from "zod";

/**
 * A waitlist entry may now sign up.
 *
 * @example
 * entry.record(WaitlistEntryAdmitted.create({ entryId: entry.id, admittedAt: at.toISOString(), invited: false }));
 */
export class WaitlistEntryAdmitted extends IntegrationEvent({
  name: "waitlist_entry.admitted",
}) {
  /** The admitted entry (`wle_`). */
  entryId!: PublicId<"wle">;

  /** When it was admitted, ISO 8601. */
  admittedAt!: string;

  /** True when an admin invited the email directly, false when the entry was admitted from the waitlist. */
  invited!: boolean;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    WaitlistEntryAdmitted,
    z.object({ entryId: publicId("wle"), admittedAt: z.string(), invited: z.boolean() }),
  ],
]);
