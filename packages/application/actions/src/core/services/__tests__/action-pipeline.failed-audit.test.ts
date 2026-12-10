/**
 * Stackra file contract:
 * Purpose: unit tests of the `action.failed` audit of `ActionPipeline` (STA-3958): an action that fails with an error
 *          that is not a refusal is audited with outcome `failed`, code `internal` and the error's class name (never
 *          its message), and counted on `action.failed` labelled by the action's key; the caller still gets the original
 *          error, also when the trail refuses the entry (then logged and counted on `audit.write_failed`); a refusal
 *          stays `refused` and a query is never audited.
 * Boundary: test only; every port is a stand-in in a map resolver.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0212 (decision 1, as amended 9 Dec 2026 by STA-3958); ADR 0136
 *                     (decision 5).
 */
import { type AnyClass, Driver } from "@stackra/container";
import { type Actor, ActorKind, Clock, Logger, Metrics, Realm } from "@stackra/contracts";
import { ErrorKind, Refusal } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";

import { AccessControl, AuditTrail, IdempotencyStore } from "#contracts/index";
import type { AuditEntry } from "#contracts/index";
import { Action } from "#core/bases/action.base";
import { AUDIT_WRITE_FAILED } from "#core/constants/audit-write-failed.constant";
import { AUDIT_WRITE_FAILED_METRIC } from "#core/constants/audit-write-failed-metric.constant";
import { MemoryIdempotencyStoreDriver } from "#core/drivers/memory-idempotency-store.driver";
import { ActionPipeline } from "#core/services/action-pipeline.service";
import type { Resolver } from "#core/types/resolver.type";

const NOW = new Date("2026-12-09T10:00:00.000Z");
const user: Actor = { kind: ActorKind.User, id: "usr_1", realm: Realm.Customer, scopeId: "ten_1" };

class FixedClock extends Clock {
  now(): Date {
    return new Date(NOW);
  }
}

class OpenAccess extends Driver(AccessControl) {
  async require(): Promise<void> {}

  async authorize(): Promise<void> {}
}

class BrokenError extends Error {
  override readonly name = "BrokenError";
}

class NoteTakenError extends Refusal({ kind: ErrorKind.Conflict }) {}

/** A write that fails with a bug, or refuses, as asked. */
class SaveNoteAction extends Action({
  key: "note.save",
  actors: [ActorKind.User],
}) {
  async handle(input: { refuse?: boolean }): Promise<{ saved: true }> {
    if (input.refuse === true) throw NoteTakenError.create();
    throw new BrokenError("row 42 for alice@example.com is corrupt");
  }
}

/** A pipeline whose trail records (or refuses), with recording metrics and a logger. */
function setup(failingTrail = false) {
  const entries: AuditEntry[] = [];
  const counted: unknown[][] = [];
  const errors: unknown[][] = [];
  class Trail extends Driver(AuditTrail) {
    async record(entry: AuditEntry): Promise<void> {
      if (failingTrail) throw new Error("trail down");
      entries.push(entry);
    }
  }
  const map = new Map<AnyClass, object>([
    [Clock, new FixedClock()],
    [AccessControl, new OpenAccess()],
    [IdempotencyStore, new MemoryIdempotencyStoreDriver(new FixedClock())],
    [SaveNoteAction, new SaveNoteAction()],
    [AuditTrail, new Trail()],
    [Metrics, { counter: (...args: unknown[]) => counted.push(args) }],
    [
      Logger,
      {
        debug: () => undefined,
        info: () => undefined,
        warn: () => undefined,
        error: (...args: unknown[]) => errors.push(args),
      },
    ],
  ]);
  const resolver: Resolver = {
    has: (token) => map.has(token),
    get: <T extends object>(token: AnyClass<T>): T => map.get(token) as T,
  };
  return { pipeline: new ActionPipeline(resolver), entries, counted, errors };
}

describe("ActionPipeline action.failed audit (STA-3958)", () => {
  it("audits an internal failure as failed/internal with the error's class name, never its message", async () => {
    const { pipeline, entries, counted } = setup();
    await expect(pipeline.execute(SaveNoteAction, {}, { actor: user })).rejects.toBeInstanceOf(
      BrokenError,
    );
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      outcome: "failed",
      code: "internal",
      fields: { error: "BrokenError" },
    });
    expect(JSON.stringify(entries[0]?.fields)).not.toContain("alice");
    expect(counted).toContainEqual(["action.failed", 1, { key: entries[0]?.call.key }]);
  });

  it("keeps a refusal as refused, uncounted as a failure", async () => {
    const { pipeline, entries, counted } = setup();
    await expect(
      pipeline.execute(SaveNoteAction, { refuse: true }, { actor: user }),
    ).rejects.toBeInstanceOf(NoteTakenError);
    expect(entries.map((entry) => entry.outcome)).toEqual(["refused"]);
    expect(counted.filter(([name]) => name === "action.failed")).toEqual([]);
  });

  it("answers the original error when the trail refuses the failure's entry, and logs and counts the gap", async () => {
    const { pipeline, counted, errors } = setup(true);
    await expect(pipeline.execute(SaveNoteAction, {}, { actor: user })).rejects.toBeInstanceOf(
      BrokenError,
    );
    expect(errors.map(([event]) => event)).toContain(AUDIT_WRITE_FAILED);
    expect(counted).toContainEqual([AUDIT_WRITE_FAILED_METRIC, 1, { event: "action.failed" }]);
  });
});
