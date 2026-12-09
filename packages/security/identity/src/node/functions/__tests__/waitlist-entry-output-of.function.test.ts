/**
 * Stackra file contract:
 * Purpose: unit tests of `waitlistEntryOutputOf` (STA-3546): the admin waitlist actions' answer carries the entry's
 *          public id, status and invited flag, and never its email.
 * Boundary: test only; plain entries built in memory, no store.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0305 (rule 28); STA-3546.
 */
import type { PublicId } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { WaitlistStatus } from "#contracts/enums/waitlist-status.enum";
import { waitlistEntryOutputOf } from "#node/functions/waitlist-entry-output-of.function";
import { WaitlistEntry } from "#node/models/waitlist-entry.model";

describe("waitlistEntryOutputOf", () => {
  it("answers the entry's id, status and invited flag, never its email", () => {
    const entryId = "wle_01ja0000000000000000000011" as PublicId<"wle">;
    const entry = Object.assign(new WaitlistEntry(), {
      id: entryId,
      email: "rana@example.com",
      status: WaitlistStatus.Admitted,
      invited: true,
    });

    const output = waitlistEntryOutputOf(entry);

    expect(output).toEqual({ entryId, status: WaitlistStatus.Admitted, invited: true });
    expect(JSON.stringify(output)).not.toContain("rana@example.com");
  });
});
