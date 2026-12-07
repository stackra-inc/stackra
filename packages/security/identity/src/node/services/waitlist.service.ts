/**
 * Stackra file contract:
 * Purpose: `WaitlistService`, the waitlist's write side (STA-3546): an email joins once per owner, an admin admits a
 *          waiting entry, or invites an email so it may sign up without waiting; and the one read the sign-up gate
 *          makes, whether an email holds an admitted entry. The only code that writes `WaitlistEntry.status`.
 * Boundary: `CrudService<WaitlistEntry>` supplies every standard read and write; this class adds `join`, `admit`,
 *           `invite` and `isAdmitted`. It runs inside the caller's transaction, in the caller's tenant (or the
 *           platform): the table's forced policy keeps each owner's emails apart, so nothing here names an owner. An
 *           email is trimmed and lower-cased before every read and write, so case never makes a second entry.
 *           Admission is idempotent: admitting an admitted entry changes and records nothing. `waitlist_entry.admitted`
 *           is recorded on the entry and reaches the outbox when the unit of work flushes, so a rolled-back admission
 *           emits nothing. It never logs, returns to a joiner or puts in an event the email.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 13, 16 and 27); ADR 0141 (integration events); ADR 0134 (personal data);
 *                     STA-3546.
 */
import { CrudService } from "@stackra/database";

import { WaitlistStatus } from "#contracts/enums/waitlist-status.enum";
import { WaitlistEntryAdmitted } from "#core/events/waitlist-entry-admitted.event";
import type { WaitlistEntry } from "#node/models/waitlist-entry.model";

/** The stored form of an email: trimmed and lower-cased, so `Rana@Example.com ` and `rana@example.com` are one entry. */
const normalized = (email: string): string => email.trim().toLowerCase();

/**
 * The waitlist entry aggregate's write side.
 *
 * @example
 * await this.waitlist.join("rana@example.com");
 * await this.waitlist.admit(entry, ctx.actor.id, ctx.now());
 */
export class WaitlistService extends CrudService<WaitlistEntry> {
  /**
   * Puts `email` on the waitlist of the running call's owner, or answers the entry it already has (waiting or
   * admitted), so a repeat joins nothing.
   */
  async join(email: string): Promise<WaitlistEntry> {
    const address = normalized(email);
    const existing = await this.findOne({ email: address });
    if (existing) return existing;
    return this.create({ email: address });
  }

  /**
   * Lets `entry` sign up: sets it admitted at `at` by `by` and records `waitlist_entry.admitted`. An entry already
   * admitted is left as it is and records nothing.
   *
   * @param by - the public id of the person or agent who admitted it.
   */
  async admit(entry: WaitlistEntry, by: string, at: Date): Promise<void> {
    if (entry.isAdmitted) return;
    entry.status = WaitlistStatus.Admitted;
    entry.admittedAt = at;
    entry.admittedBy = by;
    entry.record(
      WaitlistEntryAdmitted.create({
        entryId: entry.id,
        admittedAt: at.toISOString(),
        invited: entry.invited,
      }),
    );
  }

  /**
   * Invites `email`: an email with no entry gets one, marked invited and admitted at once; a waiting entry is
   * admitted as an invitation; an admitted entry is answered unchanged.
   *
   * @param by - the public id of the person or agent who invited it.
   */
  async invite(email: string, by: string, at: Date): Promise<WaitlistEntry> {
    const entry = await this.join(email);
    if (entry.isAdmitted) return entry;
    entry.invited = true;
    await this.admit(entry, by, at);
    return entry;
  }

  /** Whether `email` holds an admitted entry on the running call's owner's waitlist. */
  async isAdmitted(email: string): Promise<boolean> {
    const entry = await this.findOne({ email: normalized(email) });
    return entry?.isAdmitted ?? false;
  }
}
