/**
 * Stackra file contract:
 * Purpose: unit tests of `seedScopeRoot`: a tree with no root gets the node at `ScopeConfig.root`, at the first declared
 *          level, read and added inside one session over the root's path (the only session whose row security shows
 *          and accepts that row); a second boot finds it and adds nothing, answering the same id; a service without the
 *          node service, the database or the config, or a config with no level, adds nothing and answers `undefined`
 *          (STA-3274, the dev owner's grant must name a node the tree holds).
 * Boundary: test only; a stand-in node service that records the session each call ran in, and a stand-in database that
 *           opens a session for each `withScope`. The Postgres policy itself is tested with the migration.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0327 (decisions 2, 3 and 7); STA-2810; STA-3274.
 */
import { buildConfig } from "@stackra/config";
import type { Container } from "@stackra/container";
import type { ScopeRef } from "@stackra/contracts";
import { Database } from "@stackra/database";
import { beforeEach, describe, expect, it } from "@stackra/testing";

import { ScopeConfig } from "#config/scope.config";
import type { ScopeNodeDraft } from "#contracts/index";
import { seedScopeRoot } from "#node/functions/seed-scope-root.function";
import { ScopeNodeService } from "#node/services/scope-node.service";

/** The paths of the session open now (none: outside every session). */
let open: readonly string[] | undefined;

/** A database that opens a session over `scopes`' paths for each `withScope` and runs `work` inside it. */
class SessionDatabase extends Database {
  em(): ReturnType<Database["em"]> {
    throw new Error("not used");
  }

  transaction<T>(work: () => Promise<T>): Promise<T> {
    return work();
  }

  async withScope<T>(scopes: ScopeRef | readonly ScopeRef[], work: () => Promise<T>): Promise<T> {
    open = ("path" in scopes ? [scopes] : scopes).map((scope) => scope.path);
    try {
      return await work();
    } finally {
      open = undefined;
    }
  }

  async close(): Promise<void> {
    await Promise.resolve();
  }
}

/** A stored node, as the stand-in service keeps it. */
interface Row {
  readonly id: ScopeRef["id"];
  readonly scopePath: string;
  readonly level: string;
  readonly name: string;
}

/** A node service over `rows` that records the session paths each read and add ran in. */
function nodesOver(rows: Row[]): { service: ScopeNodeService; calls: string[] } {
  const calls: string[] = [];
  const service = {
    async findOne(where: { scopePath: string }): Promise<Row | null> {
      calls.push(`findOne ${where.scopePath} in ${(open ?? []).join("|")}`);
      return rows.find((row) => row.scopePath === where.scopePath) ?? null;
    },
    async add(draft: ScopeNodeDraft): Promise<Row> {
      calls.push(`add ${draft.label} at ${draft.level} in ${(open ?? []).join("|")}`);
      const row = {
        id: "scp_01j9z3k4m5n6p7q8r9s0t1v2w0",
        scopePath: draft.label,
        level: draft.level,
        name: draft.name,
      } as const;
      rows.push(row);
      return row;
    },
  } as unknown as ScopeNodeService;
  return { service, calls };
}

/** A container binding `bindings` by token. */
function containerOf(bindings: ReadonlyMap<unknown, unknown>): Pick<Container, "get" | "has"> {
  return {
    has: (token: unknown) => bindings.has(token),
    get: (token: unknown) => bindings.get(token),
  } as unknown as Pick<Container, "get" | "has">;
}

beforeEach(() => {
  open = undefined;
});

describe(seedScopeRoot, () => {
  it("adds the root at ScopeConfig.root and the first level once, in a session over the root's path", async () => {
    const rows: Row[] = [];
    const { service, calls } = nodesOver(rows);
    const container = containerOf(
      new Map<unknown, unknown>([
        [ScopeNodeService, service],
        [Database, new SessionDatabase()],
        [ScopeConfig, buildConfig(ScopeConfig)],
      ]),
    );
    const root = await seedScopeRoot(container);
    expect(root).toEqual({ id: "scp_01j9z3k4m5n6p7q8r9s0t1v2w0", path: "platform" });
    expect(calls).toEqual(["findOne platform in platform", "add platform at platform in platform"]);
    // a second boot finds the node and adds nothing
    expect(await seedScopeRoot(container)).toEqual(root);
    expect(calls.slice(2)).toEqual(["findOne platform in platform"]);
    expect(rows).toHaveLength(1);
    expect(open).toBeUndefined();
  });

  it("adds nothing without the node service, the database or the config, or with no level", async () => {
    const { service, calls } = nodesOver([]);
    const all: [unknown, unknown][] = [
      [ScopeNodeService, service],
      [Database, new SessionDatabase()],
      [ScopeConfig, buildConfig(ScopeConfig)],
    ];
    for (const missing of all) {
      const bindings = new Map(all.filter((binding) => binding !== missing));
      // oxlint-disable-next-line no-await-in-loop -- reason: one container at a time, each must add nothing
      expect(await seedScopeRoot(containerOf(bindings))).toBeUndefined();
    }
    const noLevels = Object.assign(Object.create(ScopeConfig.prototype) as ScopeConfig, {
      root: "platform",
      levels: [],
    });
    const bindings = new Map<unknown, unknown>([...all.slice(0, 2), [ScopeConfig, noLevels]]);
    expect(await seedScopeRoot(containerOf(bindings))).toBeUndefined();
    expect(calls).toEqual([]);
  });
});
