/**
 * Stackra file contract:
 * Purpose: `WaitlistEntryOutput`, what the admin waitlist actions (`identity.waitlist_entry.admit@1` and
 *          `.invite@1`) answer: the entry and where it stands now (STA-3546).
 * Boundary: a shape class in its own file; ids and codes only, never the email (the caller already has it, and the
 *           View page reads it through the standard read). It registers its schema when the module loads (STA-339
 *           replaces the registration).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 4, 13 and 26); ADR 0305 (one declaration per file); STA-3546.
 */
import { Enum, type PublicId } from "@stackra/contracts";
import { publicId, registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

import { WaitlistStatus } from "#contracts/enums/waitlist-status.enum";

/**
 * The entry after the call.
 *
 * @example
 * return WaitlistEntryOutput.create({ entryId: entry.id, status: entry.status, invited: entry.invited });
 */
export class WaitlistEntryOutput extends Schema {
  /** The entry's public id. */
  entryId!: PublicId<"wle">;

  /** Where the entry stands now; `admitted` after either action. */
  status!: WaitlistStatus;

  /** Whether the entry was let in by an invitation rather than from the waitlist. */
  invited!: boolean;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    WaitlistEntryOutput,
    z.object({
      entryId: publicId("wle"),
      status: z.enum(Enum.values(WaitlistStatus)),
      invited: z.boolean(),
    }),
  ],
]);
