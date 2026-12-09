/**
 * Stackra file contract:
 * Purpose: unit tests of `withTelemetryContext` and `currentTelemetryContext`: the ids follow `await`, an inner context
 *          adds to the outer one and wins where it sets a field, an empty or absent field keeps the outer value, the
 *          context ends with its work, and outside every context the read is empty.
 * Boundary: test only; Node's AsyncLocalStorage, reached the way the package reaches it.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0147 (decision 1; amendment of 2026-12-09: one correlation id);
 *                     STA-3949.
 */
import { describe, expect, it } from "@stackra/testing";

import { currentTelemetryContext } from "#core/functions/current-telemetry-context.function";
import { withTelemetryContext } from "#core/functions/with-telemetry-context.function";

describe(withTelemetryContext, () => {
  it("carries the ids across await and merges an inner context over the outer", async () => {
    const seen = await withTelemetryContext(
      { correlationId: "req_1", scopeId: "scp_a" },
      async () => {
        await Promise.resolve();
        return withTelemetryContext(
          { traceId: "t".repeat(32), scopeId: "scp_b", actorId: "" },
          async () => {
            await new Promise((resolve) => {
              setTimeout(resolve, 1);
            });
            return currentTelemetryContext();
          },
        );
      },
    );
    expect(seen).toEqual({ correlationId: "req_1", scopeId: "scp_b", traceId: "t".repeat(32) });
  });

  it("ends with its work and reads empty outside every context", async () => {
    await withTelemetryContext({ correlationId: "req_2" }, async () => undefined);
    expect(currentTelemetryContext()).toEqual({});
  });

  it("answers what the work answers", () => {
    expect(withTelemetryContext({ correlationId: "req_3" }, () => 42)).toBe(42);
  });
});
