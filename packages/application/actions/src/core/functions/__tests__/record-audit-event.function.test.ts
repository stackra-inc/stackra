/**
 * Stackra file contract:
 * Purpose: unit tests of `recordAuditEvent` (STA-3958): it counts every event, writes one `AuditEntry` under the
 *          surface's class and the event's key, takes the running call's actor and tenant when the event names none
 *          (else the platform), samples by `AuditConfig.sampling` over the definition's default, records nothing
 *          without a container or a trail, and on a refused write logs `audit_write_failed`, counts it and rejects only
 *          with `failClosed`.
 * Boundary: test only; the container is a map stand-in of recording ports.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0212 (decision 1, as amended 9 Dec 2026 by STA-3958); ADR 0184.
 */
import type { Container } from "@stackra/container";
import { type Actor, ActorKind, ApiArea, Logger, Metrics } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { AuditConfig } from "#config/audit.config";
import { AuditTrail, ContextStorage } from "#contracts/index";
import type { AuditEntry } from "#contracts/index";
import { AUDIT_WRITE_FAILED } from "#core/constants/audit-write-failed.constant";
import { AUDIT_WRITE_FAILED_METRIC } from "#core/constants/audit-write-failed-metric.constant";
import { recordAuditEvent } from "#core/functions/record-audit-event.function";
import type { AuditEvent } from "#core/types/audit-event.type";

class Surface {}

const EVENT = Object.freeze({ name: "thing.happened", key: "thing.happened@1" });

const event: AuditEvent = {
  event: EVENT,
  source: Surface,
  outcome: "refused",
  code: "bad_thing",
  fields: { id: "thg_1" },
  labels: { reason: "bad" },
};

const staff: Actor = {
  kind: ActorKind.Service,
  id: "svc_1",
  scopeId: "scp_01j9z3k4m5n6p7q8r9s0t1v2w1",
};

/** A container stand-in binding recording ports and whatever `extra` adds. */
function portsWith(
  options: { readonly failing?: boolean; readonly extra?: [unknown, object][] } = {},
) {
  const counted: unknown[][] = [];
  const entries: AuditEntry[] = [];
  const errors: unknown[][] = [];
  const bindings = new Map<unknown, object>([
    [Metrics, { counter: (...args: unknown[]) => counted.push(args) }],
    [Logger, { error: (...args: unknown[]) => errors.push(args) }],
    [
      AuditTrail,
      {
        record: async (entry: AuditEntry) => {
          if (options.failing === true) throw new TypeError("trail down");
          entries.push(entry);
        },
      },
    ],
    ...(options.extra ?? []),
  ]);
  const container = {
    has: (token: unknown) => bindings.has(token),
    get: (token: unknown) => bindings.get(token),
  } as unknown as Container;
  return { container, counted, entries, errors };
}

describe("recordAuditEvent", () => {
  it("counts the event and writes its entry as the platform outside every call", async () => {
    const { container, counted, entries } = portsWith();
    await expect(recordAuditEvent(container, event)).resolves.toBe(true);
    expect(counted).toEqual([["thing.happened", 1, { reason: "bad" }]]);
    expect(entries).toHaveLength(1);
    const [entry] = entries;
    expect(entry?.call).toMatchObject({
      type: Surface,
      kind: "action",
      key: "thing.happened@1",
      actor: { kind: ActorKind.System },
      area: ApiArea.Platform,
    });
    expect(entry?.call.scopeId).toBeUndefined();
    expect(entry?.call.callId).toMatch(/^aev_/);
    expect(entry).toMatchObject({ outcome: "refused", code: "bad_thing", fields: { id: "thg_1" } });
  });

  it("takes the running call's actor and tenant when the event names none", async () => {
    const running = { actor: staff, scopeId: staff.scopeId };
    const { container, entries } = portsWith({
      extra: [[ContextStorage, { current: () => running, run: () => undefined }]],
    });
    await recordAuditEvent(container, event);
    expect(entries[0]?.call.actor).toBe(staff);
    expect(entries[0]?.call.scopeId).toBe(staff.scopeId);
  });

  it("samples the entry by the configured rate over the default, and always counts", async () => {
    const off = portsWith({ extra: [[AuditConfig, { sampling: { "thing.happened": 0 } }]] });
    await expect(recordAuditEvent(off.container, event)).resolves.toBe(false);
    expect(off.counted).toHaveLength(1);
    expect(off.entries).toEqual([]);
    const sampledOut = portsWith();
    await recordAuditEvent(sampledOut.container, { ...event, event: { ...EVENT, sampleRate: 0 } });
    expect(sampledOut.entries).toEqual([]);
    const configuredOn = portsWith({
      extra: [[AuditConfig, { sampling: { "thing.happened": 1 } }]],
    });
    await recordAuditEvent(configuredOn.container, {
      ...event,
      event: { ...EVENT, sampleRate: 0 },
    });
    expect(configuredOn.entries).toHaveLength(1);
  });

  it("records nothing without a container", async () => {
    await expect(recordAuditEvent(undefined, event)).resolves.toBe(false);
  });

  it("logs and counts a refused write, and rejects only when fail-closed", async () => {
    const open = portsWith({ failing: true });
    await expect(recordAuditEvent(open.container, event)).resolves.toBe(false);
    expect(open.errors).toEqual([
      [AUDIT_WRITE_FAILED, { event: "thing.happened", error: "TypeError" }],
    ]);
    expect(open.counted).toContainEqual([
      AUDIT_WRITE_FAILED_METRIC,
      1,
      { event: "thing.happened" },
    ]);
    const closed = portsWith({ failing: true });
    await expect(recordAuditEvent(closed.container, event, { failClosed: true })).rejects.toThrow(
      "trail down",
    );
  });
});
