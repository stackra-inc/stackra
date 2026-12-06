/**
 * Stackra file contract:
 * Purpose: unit tests of `runRealtimeDriverConformance`: the memory driver over one `RealtimeHub` passes every case
 *          (its sibling is a second driver over the same hub); a skipped case is left out; a case that throws, or a
 *          driver that counts wrongly, is reported as a mismatch of that case, never a crash; a subject without a
 *          sibling misses `realtime.across-instances` with the reason.
 * Boundary: test only; real timers, short waits.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0142; ADR 0542 (conformance plan).
 */
import { buildConfig } from "@stackra/config";
import { Realm } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { RealtimeConfig } from "#config/realtime.config";
import type { RealtimeDriver } from "#contracts/ports/realtime-driver.port";
import type { RealtimeBroadcast } from "#contracts/types/realtime-broadcast.type";
import type { RealtimeSession } from "#contracts/types/realtime-session.type";
import { MemoryRealtimeDriver } from "#core/drivers/memory-realtime.driver";
import { RealtimeHub } from "#core/services/realtime-hub.service";
import { REALTIME_CONFORMANCE_PERMISSION } from "#testing/constants/realtime-conformance-permission.constant";
import { runRealtimeDriverConformance } from "#testing/functions/run-realtime-driver-conformance.function";
import type { RealtimeConformanceSubject } from "#testing/types/realtime-conformance-subject.type";

/** The session that may receive the suite's broadcasts on `channel`. */
function sessionFor(channel: string): RealtimeSession {
  const [audience, id] = channel.split(".") as [string, string];
  return audience === "tenant"
    ? {
        principalId: "usr_cf",
        scopeId: id,
        realm: Realm.Staff,
        permissions: [REALTIME_CONFORMANCE_PERMISSION],
      }
    : { principalId: id, permissions: [REALTIME_CONFORMANCE_PERMISSION] };
}

/** The memory driver over a fresh hub, with a sibling over the same hub. */
async function memorySubject(): Promise<RealtimeConformanceSubject> {
  const hub = new RealtimeHub(buildConfig(RealtimeConfig));
  const driver = new MemoryRealtimeDriver(hub);
  return {
    driver,
    connect: async (channel) => {
      const received: unknown[] = [];
      const leave = driver.connect(hub.issueToken(sessionFor(channel)).token, (message) => {
        received.push(message);
      });
      return { received: () => received, close: () => leave?.() };
    },
    sibling: () => new MemoryRealtimeDriver(hub),
  };
}

describe("runRealtimeDriverConformance", () => {
  it("passes the memory driver on every case", async () => {
    const results = await runRealtimeDriverConformance(memorySubject);
    expect(results.map((result) => result.caseId)).toEqual([
      "realtime.delivers",
      "realtime.channels-apart",
      "realtime.closed",
      "realtime.across-instances",
    ]);
    expect(results.flatMap((result) => result.mismatches)).toEqual([]);
  });

  it("leaves out a skipped case", async () => {
    const results = await runRealtimeDriverConformance(memorySubject, {
      skip: ["realtime.across-instances"],
    });
    expect(results.map((result) => result.caseId)).not.toContain("realtime.across-instances");
  });

  it("reports a throwing case, a wrong count and a missing sibling as mismatches", async () => {
    const results = await runRealtimeDriverConformance(
      async () => {
        const { driver, connect } = await memorySubject();
        return {
          driver: {
            publish: async (broadcast: RealtimeBroadcast) => (await driver.publish(broadcast)) + 1,
          } as unknown as RealtimeDriver,
          connect: async (channel) => {
            if (channel.endsWith("cf2.conformance")) throw new Error("no second tenant");
            return connect(channel);
          },
        };
      },
      { timeoutMs: 20, quietMs: 1 },
    );
    expect(Object.fromEntries(results.map((result) => [result.caseId, result.mismatches]))).toEqual(
      {
        "realtime.delivers": ["publish count: expected 2, got 3"],
        "realtime.channels-apart": ["threw: no second tenant"],
        "realtime.closed": ["publish count: expected 0, got 1"],
        "realtime.across-instances": [
          "no sibling driver: the subject must give one, or the driver skips this case with its reason",
        ],
      },
    );
  });
});
