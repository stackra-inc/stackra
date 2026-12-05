/**
 * Stackra file contract:
 * Purpose: fixture tests of the decision contract: `DecisionKind` holds the five kinds; `DECISION_REQUEST_SCHEMA`
 *          takes a request of each kind (with and without a preview) and survives a JSON round trip; it refuses an
 *          unknown kind, a missing `undoable`, an expiry that is not an ISO date-time and a preview over its bounds;
 *          `DecisionAnswer` is the `decide` message's body.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 11, 23 and 24).
 */
import { Enum } from "@stackra/contracts";
import { describe, expect, expectTypeOf, it } from "@stackra/testing";

import type { DecisionAnswer } from "#contracts/wire/decision-answer.type";
import type { DecisionChoice } from "#contracts/wire/decision-choice.enum";
import { DecisionKind } from "#contracts/wire/decision-kind.enum";
import { DECISION_REQUEST_SCHEMA } from "#contracts/wire/decision-request-schema.constant";
import type { DecisionRequest } from "#contracts/wire/decision-request.type";

/** A value sent over the wire and read back: JSON text encoded to bytes and decoded again. */
const overTheWire = (value: unknown): unknown =>
  JSON.parse(new TextDecoder().decode(new TextEncoder().encode(JSON.stringify(value))));

/** A request of each kind. */
const VALID: readonly DecisionRequest[] = [
  {
    kind: "approval",
    token: "apr_1",
    expiresAt: "2026-12-05T10:15:00Z",
    undoable: false,
    preview: {
      title: "Refund order 1042",
      lines: ["Amount: 120.00 SAR", "To: card ending 4242"],
      amount: { value: "120.00", currency: "SAR" },
      diff: [{ path: "status", before: "paid", after: "refunded" }],
    },
  },
  { kind: "ask", token: "ask_1", expiresAt: "2026-12-05T10:15:00Z", undoable: true },
  { kind: "plan", token: "pln_1", expiresAt: "2026-12-05T10:15:00+03:00", undoable: true },
  { kind: "budget", token: "bud_1", expiresAt: "2026-12-05T10:15:00Z", undoable: false },
  { kind: "named_approval", token: "apr_2", expiresAt: "2026-12-05T10:15:00Z", undoable: false },
];

describe("DECISION_REQUEST_SCHEMA", () => {
  it("cuts a long preview line for display instead of refusing it", () => {
    const parsed = DECISION_REQUEST_SCHEMA.parse({
      kind: "approval",
      token: "apr_9",
      expiresAt: "2999-01-01T00:00:00Z",
      undoable: false,
      preview: { title: "x", lines: ["y".repeat(500)] },
    });
    expect(parsed.preview?.lines[0]).toHaveLength(200);
  });

  it("names the five decision kinds", () => {
    expect(Enum.values(DecisionKind)).toEqual([
      "approval",
      "ask",
      "plan",
      "budget",
      "named_approval",
    ]);
  });

  it("takes a request of each kind and round-trips it through JSON", () => {
    for (const request of VALID)
      expect(DECISION_REQUEST_SCHEMA.parse(overTheWire(request))).toEqual(request);
  });

  it.each([
    [
      "an unknown kind",
      { kind: "vote", token: "t", expiresAt: "2026-12-05T10:15:00Z", undoable: false },
    ],
    ["no undoable", { kind: "approval", token: "t", expiresAt: "2026-12-05T10:15:00Z" }],
    ["a bad expiry", { kind: "approval", token: "t", expiresAt: "in 15 minutes", undoable: false }],
    [
      "a preview of thirteen lines",
      {
        kind: "approval",
        token: "t",
        expiresAt: "2026-12-05T10:15:00Z",
        undoable: false,
        preview: { title: "x", lines: Array(13).fill("line") },
      },
    ],
    [
      "an amount typed as a float",
      {
        kind: "approval",
        token: "t",
        expiresAt: "2026-12-05T10:15:00Z",
        undoable: false,
        preview: { title: "x", lines: [], amount: { value: 120.5, currency: "SAR" } },
      },
    ],
  ])("refuses %s", (_why, request) => {
    expect(DECISION_REQUEST_SCHEMA.safeParse(request).success).toBe(false);
  });

  it("types the answer as the decide message's body", () => {
    expectTypeOf<DecisionAnswer["decision"]>().toEqualTypeOf<DecisionChoice>();
    expectTypeOf<DecisionAnswer["token"]>().toEqualTypeOf<string>();
    expectTypeOf<keyof DecisionAnswer>().toEqualTypeOf<"token" | "decision" | "note">();
  });
});
