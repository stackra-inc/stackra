/**
 * Stackra file contract:
 * Purpose: tests of `checkSend` and the helpers under the transports: the send rule refuses empty, over-long,
 *          closed, offline and busy sends and trims the text it allows; `createSeqGate` applies in order, drops
 *          duplicates, reports gaps and lets `refused` and `pong` through; `nextBackoffDelay` doubles from half a
 *          second and never passes its cap plus jitter.
 * Boundary: test only; pure functions.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 12 and 13, and the Enforcement of 1.7).
 */
import { describe, expect, it } from "@stackra/testing";

import { checkSend } from "#client/functions/check-send.function";
import { createSeqGate } from "#client/functions/create-seq-gate.function";
import { nextBackoffDelay } from "#client/functions/next-backoff-delay.function";
import type { AssistantSnapshot } from "#client/types/assistant-snapshot.type";
import type { AssistantServerMessage } from "#contracts/wire/assistant-server-message.type";

/** A connected, idle snapshot. */
const IDLE: AssistantSnapshot = {
  state: "idle",
  transport: "open",
  threadId: null,
  runId: undefined,
  decisions: [],
  refusal: undefined,
};

/** A state message with a `seq`. */
const state = (seq: number): AssistantServerMessage => ({
  type: "state",
  seq,
  state: { runId: "run_1", status: "running", decisions: [] },
});

describe("checkSend", () => {
  it("allows a trimmed message when idle and open", () => {
    expect(checkSend("  hello  ", IDLE, 2000)).toEqual({ ok: true, text: "hello" });
  });

  it.each([
    ["empty", "   ", IDLE, 2000],
    ["too_long", "x".repeat(11), IDLE, 10],
    ["too_long", "x".repeat(20_001), IDLE, 50_000],
    ["closed", "hi", { ...IDLE, transport: "closed" }, 2000],
    ["offline", "hi", { ...IDLE, transport: "reconnecting" }, 2000],
    ["offline", "hi", { ...IDLE, transport: "offline" }, 2000],
    ["busy", "hi", { ...IDLE, state: "streaming" }, 2000],
    ["busy", "hi", { ...IDLE, state: "waiting_decision" }, 2000],
  ] as const)("refuses as %s", (reason, text, snapshot, maxLength) => {
    expect(checkSend(text, snapshot, maxLength)).toEqual({ ok: false, reason });
  });
});

describe("createSeqGate", () => {
  it("applies in order, drops duplicates, reports gaps and passes unsequenced messages", () => {
    const gate = createSeqGate(1);
    expect(gate.check(state(1))).toBe("duplicate");
    expect(gate.check(state(2))).toBe("apply");
    expect(gate.check(state(4))).toBe("gap");
    expect(gate.last).toBe(2);
    expect(gate.check({ type: "pong" })).toBe("apply");
    expect(gate.check({ type: "refused", code: "busy" })).toBe("apply");
    expect(gate.check(state(3))).toBe("apply");
  });
});

describe("nextBackoffDelay", () => {
  it("doubles from half a second and stays under the cap plus jitter", () => {
    expect([0, 1, 2, 3].map((attempt) => nextBackoffDelay(attempt, () => 0))).toEqual([
      500, 1000, 2000, 4000,
    ]);
    expect(nextBackoffDelay(6, () => 0)).toBe(30_000);
    expect(nextBackoffDelay(10_000, () => 1)).toBe(37_500);
    expect(nextBackoffDelay(-3, () => 0)).toBe(500);
  });
});
