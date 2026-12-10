/**
 * Stackra file contract:
 * Purpose: unit tests of the `ledger.posted` audit of `Journal` (STA-3958): a balanced posting, a single entry and a set
 *          of reversals each write one audit entry (the model, the shape and each line) and one on the counter; a
 *          duplicate or a floor refusal writes nothing and audits nothing; the entry takes the running call's tenant and
 *          actor, so it joins that tenant's chain; a trail that refuses the entry fails the write (fail closed, ADR 0212
 *          decision 4); a journal without a container posts as before.
 * Boundary: test only; the entries live in `MemoryEntries`, and the container is a stand-in binding recording
 *           `Metrics`, `AuditTrail` and `ContextStorage`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0212 (decisions 1, 3 and 4, as amended 9 Dec 2026 by STA-3958); ADR 0220.
 */
import { AuditTrail, ContextStorage, type AuditEntry } from "@stackra/actions/contracts";
import type { Container } from "@stackra/container";
import { type Actor, ActorKind, Metrics } from "@stackra/contracts";
import { AppendOnly, Model } from "@stackra/model";
import { describe, expect, it } from "@stackra/testing";

import { Journaled } from "#core/decorators/journaled.decorator";

import { journalOver } from "./journal-over.fixture";
import { MemoryEntries } from "./memory-entries.fixture";

/** A points ledger row with a floor of zero. */
@Journaled({
  account: "memberId",
  amount: "points",
  floor: 0,
})
class PointsEntry extends Model.with(AppendOnly) {
  memberId!: string;

  points!: number;

  kind!: string;

  reference!: string;

  at!: Date;
}

const AT = new Date(Date.UTC(2026, 11, 9));

const CASHIER: Actor = {
  kind: ActorKind.Service,
  id: "svc_pos",
  scopeId: "scp_01j9z3k4m5n6p7q8r9s0t1v2w1",
};

/** A container stand-in with recording ports; the running call is `running` when given. */
function portsWith(options: { readonly failing?: boolean; readonly running?: object } = {}) {
  const counted: unknown[][] = [];
  const entries: AuditEntry[] = [];
  const bindings = new Map<unknown, object>([
    [Metrics, { counter: (...args: unknown[]) => counted.push(args) }],
    [
      AuditTrail,
      {
        record: async (entry: AuditEntry) => {
          if (options.failing === true) throw new Error("trail down");
          entries.push(entry);
        },
      },
    ],
    [
      ContextStorage,
      { current: () => options.running, run: (_value: object, work: () => unknown) => work() },
    ],
  ]);
  const container = {
    has: (token: unknown) => bindings.has(token),
    get: (token: unknown) => bindings.get(token),
  } as unknown as Container;
  return { container, counted, entries };
}

describe("Journal ledger.posted audit (STA-3958)", () => {
  it("audits a balanced posting with its lines, under the running call's tenant and actor", async () => {
    const ports = portsWith({ running: { actor: CASHIER, scopeId: CASHIER.scopeId } });
    const journal = journalOver(PointsEntry, new MemoryEntries(), ports.container);
    await journal.post([
      { account: "m1", amount: 120, kind: "earn", reference: "o1", at: AT },
      { account: "issued", amount: -120, kind: "earn", reference: "o1", at: AT, floor: null },
    ]);
    expect(ports.counted).toEqual([
      ["ledger.posted", 1, { model: "PointsEntry", shape: "posting" }],
    ]);
    expect(ports.entries).toHaveLength(1);
    const [entry] = ports.entries;
    expect(entry?.call.key).toBe("ledger.posted@1");
    expect(entry?.call.actor).toBe(CASHIER);
    expect(entry?.call.scopeId).toBe(CASHIER.scopeId);
    expect(entry?.outcome).toBe("ok");
    expect(entry?.fields).toEqual({
      model: "PointsEntry",
      shape: "posting",
      lines: [
        { account: "m1", amount: 120, kind: "earn", reference: "o1" },
        { account: "issued", amount: -120, kind: "earn", reference: "o1" },
      ],
    });
  });

  it("audits an entry and a reversal, and nothing for a duplicate or a floor refusal", async () => {
    const ports = portsWith();
    const journal = journalOver(PointsEntry, new MemoryEntries(), ports.container);
    const earn = { account: "m1", amount: 50, kind: "earn", reference: "o1", at: AT };
    await journal.append(earn);
    await journal.append(earn); // a duplicate: not written
    await journal.append({ account: "m1", amount: -80, kind: "redeem", reference: "r1", at: AT }); // below the floor
    await journal.reverseWhere(
      { account: "m1", kind: "earn" },
      { kind: "expire", referencePrefix: "x:", at: AT },
    );
    expect(ports.entries.map((entry) => entry.fields.shape)).toEqual(["entry", "reversal"]);
    expect(ports.entries[1]?.fields.lines).toEqual([
      { account: "m1", amount: -50, kind: "expire", reference: "x:o1" },
    ]);
    // outside every call the entry is the platform's
    expect(ports.entries[0]?.call.actor.kind).toBe(ActorKind.System);
  });

  it("fails the write when the trail refuses its evidence", async () => {
    const ports = portsWith({ failing: true });
    const journal = journalOver(PointsEntry, new MemoryEntries(), ports.container);
    await expect(
      journal.append({ account: "m1", amount: 10, kind: "earn", reference: "o1", at: AT }),
    ).rejects.toThrow("trail down");
  });

  it("posts as before without a container", async () => {
    const journal = journalOver(PointsEntry, new MemoryEntries());
    await expect(
      journal.append({ account: "m1", amount: 10, kind: "earn", reference: "o1", at: AT }),
    ).resolves.toEqual({ written: true, belowFloor: false });
  });
});
