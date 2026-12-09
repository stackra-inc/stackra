/**
 * Stackra file contract:
 * Purpose: unit tests of `ActorMismatchError`: a `Forbidden` refusal that is never retried, with code `actor_mismatch`
 *          and the event id and wire name as its only details.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0140; ADR 0495 (decision 2, amendment of 2026-12-09).
 */
import { ErrorKind, isRefusal } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";

import { ActorMismatchError } from "#core/errors/actor-mismatch.error";

describe("ActorMismatchError", () => {
  it("is a non-retryable Forbidden refusal with code actor_mismatch and the ids", () => {
    const refused = ActorMismatchError.create({
      eventId: "evt_1",
      type: "orders.order.paid.v1",
    });
    expect(isRefusal(refused, ActorMismatchError)).toBe(true);
    expect(refused.kind).toBe(ErrorKind.Forbidden);
    expect(refused.retryable).toBe(false);
    expect(refused.code).toBe("actor_mismatch");
    expect(refused.details).toEqual({ eventId: "evt_1", type: "orders.order.paid.v1" });
  });
});
