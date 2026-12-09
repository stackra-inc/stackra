/**
 * Stackra file contract:
 * Purpose: proves confirm then retry: `isStepUpRefusal` knows `step_up_required` on the value or its envelope, body or
 *          error, and nothing else; `retryAfterStepUp` returns the first answer, retries once with the same
 *          idempotency key after the person confirms, and rejects with the original refusal when the person gives up
 *          or the refusal is another one.
 * Boundary: unit test of pure functions.
 * Runtime: isomorphic
 * Governing contract: ADR 0022 (test placement); ADR 0140 (error envelope); STA-3799 (confirm, then retry).
 */
import { isStepUpRefusal } from "#core/functions/is-step-up-refusal.function";
import { retryAfterStepUp } from "#core/functions/retry-after-step-up.function";

/** The refusal a step-up-protected action answers before the person confirms. */
const REFUSAL = Object.freeze({ code: "step_up_required", category: "unauthenticated" });

describe("isStepUpRefusal", () => {
  it("knows the step-up refusal on the value, its envelope, body or error", () => {
    expect(isStepUpRefusal(REFUSAL)).toBe(true);
    expect(isStepUpRefusal({ status: 401, envelope: REFUSAL })).toBe(true);
    expect(isStepUpRefusal({ body: REFUSAL })).toBe(true);
    expect(isStepUpRefusal({ error: REFUSAL })).toBe(true);
  });

  it("refuses anything else", () => {
    expect(isStepUpRefusal({ code: "unauthenticated" })).toBe(false);
    expect(isStepUpRefusal(new Error("step_up_required"))).toBe(false);
    expect(isStepUpRefusal("step_up_required")).toBe(false);
    expect(isStepUpRefusal(null)).toBe(false);
    expect(isStepUpRefusal(undefined)).toBe(false);
  });
});

describe("retryAfterStepUp", () => {
  it("returns the first answer without asking", async () => {
    const confirm = vi.fn(() => true);
    await expect(
      retryAfterStepUp(async (key) => `done ${key}`, confirm, { idempotencyKey: "k1" }),
    ).resolves.toBe("done k1");
    expect(confirm).not.toHaveBeenCalled();
  });

  it("asks after a step-up refusal, then sends again with the same key", async () => {
    const keys: string[] = [];
    const send = async (key: string) => {
      keys.push(key);
      if (keys.length === 1) throw REFUSAL;
      return "refunded";
    };
    await expect(retryAfterStepUp(send, async () => true, { idempotencyKey: "k2" })).resolves.toBe(
      "refunded",
    );
    expect(keys).toEqual(["k2", "k2"]);
  });

  it("rejects with the refusal when the person gives up, or when it asks for something else", async () => {
    const send = vi.fn(async () => {
      throw REFUSAL;
    });
    await expect(retryAfterStepUp(send, () => false, { idempotencyKey: "k3" })).rejects.toBe(
      REFUSAL,
    );
    expect(send).toHaveBeenCalledOnce();
    const other = Object.freeze({ code: "forbidden" });
    const confirm = vi.fn(() => true);
    await expect(
      retryAfterStepUp(
        async () => {
          throw other;
        },
        confirm,
        { idempotencyKey: "k4" },
      ),
    ).rejects.toBe(other);
    expect(confirm).not.toHaveBeenCalled();
  });

  it("makes its own key when none is given, and reads the app's own test for a step-up", async () => {
    const keys: string[] = [];
    await retryAfterStepUp(
      async (key) => {
        keys.push(key);
        if (keys.length === 1) throw new Error("needs a step-up");
        return "ok";
      },
      () => true,
      { isStepUpRequired: (error) => error instanceof Error },
    );
    expect(keys[0]).toMatch(/^[0-9a-f-]{36}$/u);
    expect(keys[1]).toBe(keys[0]);
  });
});
