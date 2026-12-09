/**
 * Stackra file contract:
 * Purpose: `waitlistEntryOutputOf(entry)`, the answer of the admin waitlist actions (`identity.waitlist_entry.admit@1`
 *          and `.invite@1`): the entry's public id and where it stands now (STA-3546). One mapping for both actions,
 *          so they cannot drift apart.
 * Boundary: a pure mapping from the stored entry to `WaitlistEntryOutput`; ids and codes only, never the email.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 4 and 13); ADR 0305 (one declaration per file); STA-3546.
 */
import type { WaitlistEntry } from "#node/models/waitlist-entry.model";
import { WaitlistEntryOutput } from "#node/schemas/waitlist-entry-output.schema";

/**
 * The output of an admin waitlist action for `entry`, read after the action changed it.
 *
 * @example
 * await this.waitlist.admit(entry, ctx.actor.id, ctx.now());
 * return waitlistEntryOutputOf(entry);
 */
export function waitlistEntryOutputOf(entry: WaitlistEntry): WaitlistEntryOutput {
  return WaitlistEntryOutput.create({
    entryId: entry.id,
    status: entry.status,
    invited: entry.invited,
  });
}
