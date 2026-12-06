/**
 * Stackra file contract:
 * Purpose: unit tests of `shareMoveAllowed`: only the proposer creates a share, and only as a bare proposal; only the
 *          receiver accepts (naming its record) or declines a proposed share; either party revokes a proposed or active
 *          share in its own name only; a share that is over never moves again; a save that changes no state is
 *          allowed, and one that changes the target or the revoker without a move is not.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0343 (decisions 1 and 5); ADR 0541 (second slice).
 */
import type { PublicId } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { RevokedCopy } from "#core/enums/revoked-copy.enum";
import { ShareStatus } from "#core/enums/share-status.enum";
import type { TenantShare } from "#core/types/tenant-share.type";
import { shareMoveAllowed } from "#node/functions/share-move-allowed.function";

const FIRM = "scp_01j9z3k4m5n6p7q8r9s0t1v2a1" as PublicId<"scp">;
const CLIENT = "scp_01j9z3k4m5n6p7q8r9s0t1v2b1" as PublicId<"scp">;

const PROPOSED: TenantShare = Object.freeze({
  id: "shr_01j9z3k4m5n6p7q8r9s0t1v2s1" as PublicId<"shr">,
  proposer: FIRM,
  receiver: CLIENT,
  source: { kind: "matters.matter", id: "mtr_01j9z3k4m5n6p7q8r9s0t1v2m1" as PublicId },
  items: { document: { onRevoke: RevokedCopy.Keep, receiverWritable: false } },
  crossRegion: false,
  status: ShareStatus.Proposed,
  proposedAt: new Date("2026-12-06T10:00:00.000Z"),
  changedAt: new Date("2026-12-06T10:00:00.000Z"),
});

const TARGET = { kind: "matters.matter", id: "mtr_01j9z3k4m5n6p7q8r9s0t1v2m2" as PublicId };

const ACTIVE: TenantShare = { ...PROPOSED, status: ShareStatus.Active, target: TARGET };

const DECLINED: TenantShare = { ...PROPOSED, status: ShareStatus.Declined };

/** `share` revoked by `by`. */
const revokedBy = (share: TenantShare, by: PublicId<"scp">): TenantShare => ({
  ...share,
  status: ShareStatus.Revoked,
  revokedBy: by,
});

describe(shareMoveAllowed, () => {
  it("lets only the proposer create a share, and only as a bare proposal", () => {
    expect(shareMoveAllowed(undefined, PROPOSED, FIRM)).toBe(true);
    expect(shareMoveAllowed(undefined, PROPOSED, CLIENT)).toBe(false);
    expect(shareMoveAllowed(undefined, ACTIVE, FIRM)).toBe(false);
    expect(shareMoveAllowed(undefined, revokedBy(PROPOSED, FIRM), FIRM)).toBe(false);
  });

  it("lets only the receiver accept, naming its record", () => {
    expect(shareMoveAllowed(PROPOSED, ACTIVE, CLIENT)).toBe(true);
    expect(shareMoveAllowed(PROPOSED, ACTIVE, FIRM)).toBe(false);
    expect(shareMoveAllowed(PROPOSED, { ...PROPOSED, status: ShareStatus.Active }, CLIENT)).toBe(
      false,
    );
  });

  it("lets only the receiver decline a proposed share", () => {
    expect(shareMoveAllowed(PROPOSED, DECLINED, CLIENT)).toBe(true);
    expect(shareMoveAllowed(PROPOSED, DECLINED, FIRM)).toBe(false);
    expect(shareMoveAllowed(ACTIVE, { ...ACTIVE, status: ShareStatus.Declined }, CLIENT)).toBe(
      false,
    );
  });

  it("lets either party revoke a proposed or active share in its own name only", () => {
    expect(shareMoveAllowed(PROPOSED, revokedBy(PROPOSED, FIRM), FIRM)).toBe(true);
    expect(shareMoveAllowed(ACTIVE, revokedBy(ACTIVE, CLIENT), CLIENT)).toBe(true);
    expect(shareMoveAllowed(ACTIVE, revokedBy(ACTIVE, CLIENT), FIRM)).toBe(false);
    // a revoke that drops the receiver's record
    expect(shareMoveAllowed(ACTIVE, revokedBy(PROPOSED, FIRM), FIRM)).toBe(false);
  });

  it("never moves a share that is over", () => {
    expect(shareMoveAllowed(DECLINED, ACTIVE, CLIENT)).toBe(false);
    expect(shareMoveAllowed(DECLINED, revokedBy(DECLINED, FIRM), FIRM)).toBe(false);
    expect(shareMoveAllowed(revokedBy(PROPOSED, FIRM), ACTIVE, CLIENT)).toBe(false);
    expect(shareMoveAllowed(ACTIVE, PROPOSED, FIRM)).toBe(false);
  });

  it("allows a save that changes no state, and refuses a state change without a move", () => {
    expect(shareMoveAllowed(ACTIVE, { ...ACTIVE, changedAt: new Date() }, FIRM)).toBe(true);
    expect(
      shareMoveAllowed(ACTIVE, { ...ACTIVE, target: { ...TARGET, id: "mtr_x" as PublicId } }, FIRM),
    ).toBe(false);
    expect(shareMoveAllowed(PROPOSED, { ...PROPOSED, revokedBy: FIRM }, FIRM)).toBe(false);
  });
});
