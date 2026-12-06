/**
 * Stackra file contract:
 * Purpose: unit tests of `sameShareTerms`: a change of state keeps the terms; a change of any fixed field (the tenants,
 *          the source, the items, the region flag, the proposal time) does not; keys in another order are the same
 *          terms, as a `jsonb` column gives them back.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0343 (decisions 1 and 5); ADR 0541 (second slice).
 */
import type { PublicId } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { RevokedCopy } from "#core/enums/revoked-copy.enum";
import { ShareStatus } from "#core/enums/share-status.enum";
import type { TenantShare } from "#core/types/tenant-share.type";
import { sameShareTerms } from "#node/functions/same-share-terms.function";

const FIRM = "scp_01j9z3k4m5n6p7q8r9s0t1v2a1" as PublicId<"scp">;
const CLIENT = "scp_01j9z3k4m5n6p7q8r9s0t1v2b1" as PublicId<"scp">;

const SHARE: TenantShare = Object.freeze({
  id: "shr_01j9z3k4m5n6p7q8r9s0t1v2s1" as PublicId<"shr">,
  proposer: FIRM,
  receiver: CLIENT,
  source: { kind: "matters.matter", id: "mtr_01j9z3k4m5n6p7q8r9s0t1v2m1" as PublicId },
  items: {
    document: { onRevoke: RevokedCopy.Keep, receiverWritable: false },
  },
  crossRegion: false,
  status: ShareStatus.Proposed,
  proposedAt: new Date("2026-12-06T10:00:00.000Z"),
  changedAt: new Date("2026-12-06T10:00:00.000Z"),
});

describe(sameShareTerms, () => {
  it("keeps the terms across a change of state", () => {
    const accepted: TenantShare = {
      ...SHARE,
      status: ShareStatus.Active,
      target: { kind: "matters.matter", id: "mtr_01j9z3k4m5n6p7q8r9s0t1v2m2" as PublicId },
      changedAt: new Date("2026-12-07T10:00:00.000Z"),
    };
    expect(sameShareTerms(SHARE, accepted)).toBe(true);
  });

  it("reads keys in another order as the same terms", () => {
    const reordered: TenantShare = {
      ...SHARE,
      source: { id: SHARE.source.id, kind: SHARE.source.kind },
      items: {
        document: { receiverWritable: false, onRevoke: RevokedCopy.Keep },
      },
      proposedAt: new Date(SHARE.proposedAt),
    };
    expect(sameShareTerms(SHARE, reordered)).toBe(true);
  });

  it.each<[string, Partial<TenantShare>]>([
    ["the id", { id: "shr_01j9z3k4m5n6p7q8r9s0t1v2s2" as PublicId<"shr"> }],
    ["the proposer", { proposer: CLIENT, receiver: FIRM }],
    ["the receiver", { receiver: "scp_01j9z3k4m5n6p7q8r9s0t1v2c1" as PublicId<"scp"> }],
    ["the source", { source: { kind: "invoice", id: SHARE.source.id } }],
    ["the items", { items: {} }],
    ["the region flag", { crossRegion: true }],
    ["the proposal time", { proposedAt: new Date("2026-12-05T10:00:00.000Z") }],
  ])("tells a change of %s", (_field, change) => {
    expect(sameShareTerms(SHARE, { ...SHARE, ...change })).toBe(false);
  });
});
