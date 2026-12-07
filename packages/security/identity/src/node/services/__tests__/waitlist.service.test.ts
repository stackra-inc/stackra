/**
 * Stackra file contract:
 * Purpose: unit tests of `WaitlistService` (STA-3546): a join stores the email trimmed and lower-cased, once, and a
 *          repeat in another case answers the same entry; admitting sets the status, the time and the admitter and
 *          records `waitlist_entry.admitted` once, never twice; an invitation makes an admitted, invited entry for a
 *          new email, admits a waiting one as an invitation and leaves an admitted one unchanged; `isAdmitted` answers
 *          per normalised email; no event carries the email.
 * Boundary: test only; the service runs over an in-memory stand-in for the two repository calls it makes (`findOne`
 *           and `create`), so no database runs. Recorded events are read with `takeRecordedEvents`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0141; STA-3546.
 */
import { takeRecordedEvents } from "@stackra/events";
import { beforeEach, describe, expect, it } from "@stackra/testing";

import { WaitlistStatus } from "#contracts/enums/waitlist-status.enum";
import { WaitlistEntryAdmitted } from "#core/events/waitlist-entry-admitted.event";
import { WaitlistEntry } from "#node/models/waitlist-entry.model";
import { WaitlistService } from "#node/services/waitlist.service";

/** The instant every admission is dated by. */
const NOW = new Date("2026-12-07T09:00:00Z");

/** The admin who lets people in. */
const ADMIN = "usr_01ja0000000000000000000001";

describe("WaitlistService", () => {
  let waitlist: WaitlistService;
  let stored: WaitlistEntry[];

  beforeEach(() => {
    stored = [];
    waitlist = new WaitlistService();
    let next = 0;
    // the two repository calls the service makes, kept in memory
    Object.assign(waitlist, {
      findOne: async (where: { email: string }) =>
        stored.find((entry) => entry.email === where.email) ?? null,
      create: (data: Partial<WaitlistEntry>) => {
        next += 1;
        const entry = Object.assign(new WaitlistEntry(), {
          id: `wle_01ja00000000000000000000${String(next).padStart(2, "0")}`,
          ...data,
        });
        stored.push(entry);
        return entry;
      },
    });
  });

  it("joins an email once, trimmed and lower-cased", async () => {
    const first = await waitlist.join("  Rana@Example.com ");
    const again = await waitlist.join("rana@example.COM");

    expect(again).toBe(first);
    expect(stored).toHaveLength(1);
    expect(first.email).toBe("rana@example.com");
    expect(first.status).toBe(WaitlistStatus.Waiting);
    expect(first.isAdmitted).toBe(false);
  });

  it("admits a waiting entry once and records the admission without the email", async () => {
    const entry = await waitlist.join("rana@example.com");

    await waitlist.admit(entry, ADMIN, NOW);
    await waitlist.admit(entry, ADMIN, new Date("2026-12-08T00:00:00Z"));

    expect(entry.status).toBe(WaitlistStatus.Admitted);
    expect(entry.admittedAt).toEqual(NOW);
    expect(entry.admittedBy).toBe(ADMIN);
    const events = takeRecordedEvents(entry);
    expect(events).toEqual([
      WaitlistEntryAdmitted.create({
        entryId: entry.id,
        admittedAt: NOW.toISOString(),
        invited: false,
      }),
    ]);
    expect(JSON.stringify(events)).not.toContain("rana");
  });

  it("invites a new email as an admitted, invited entry", async () => {
    const entry = await waitlist.invite("New@Example.com", ADMIN, NOW);

    expect(entry.email).toBe("new@example.com");
    expect([entry.status, entry.invited, entry.admittedBy]).toEqual([
      WaitlistStatus.Admitted,
      true,
      ADMIN,
    ]);
    expect(takeRecordedEvents(entry)).toEqual([
      WaitlistEntryAdmitted.create({
        entryId: entry.id,
        admittedAt: NOW.toISOString(),
        invited: true,
      }),
    ]);
  });

  it("admits a waiting entry as an invitation and leaves an admitted one unchanged", async () => {
    const waiting = await waitlist.join("wait@example.com");
    await waitlist.invite("wait@example.com", ADMIN, NOW);
    expect([waiting.isAdmitted, waiting.invited]).toEqual([true, true]);
    takeRecordedEvents(waiting);

    const admitted = await waitlist.join("in@example.com");
    await waitlist.admit(admitted, ADMIN, NOW);
    takeRecordedEvents(admitted);
    const again = await waitlist.invite("in@example.com", "usr_01ja0000000000000000000002", NOW);

    expect(again).toBe(admitted);
    expect([admitted.invited, admitted.admittedBy]).toEqual([false, ADMIN]);
    expect(takeRecordedEvents(admitted)).toEqual([]);
  });

  it("answers whether an email holds an admitted entry", async () => {
    const entry = await waitlist.join("rana@example.com");
    expect(await waitlist.isAdmitted("Rana@example.com")).toBe(false);
    expect(await waitlist.isAdmitted("nobody@example.com")).toBe(false);

    await waitlist.admit(entry, ADMIN, NOW);

    expect(await waitlist.isAdmitted(" RANA@example.com")).toBe(true);
  });
});
