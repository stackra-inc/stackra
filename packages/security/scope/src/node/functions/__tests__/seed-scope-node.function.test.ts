/**
 * Stackra file contract:
 * Purpose: unit tests of `seedScopeNode` (STA-2829): a tree without the node gets it under the parent, with the
 *          caller's id, level and name at the parent's path plus the label, read and added inside one session over the
 *          parent's path; a second boot finds it by id and adds nothing; a label whose path another node holds takes a
 *          suffix of the id; a held node at another level than the one named is moved to it; with no level named, the
 *          first level `ScopeConfig.levels` allows under the parent's; a label that is not one path label is refused;
 *          no parent, id, node service, database or allowed level adds nothing and answers `undefined`.
 * Boundary: test only; a stand-in node service that records the session each call ran in, and a stand-in database that
 *           opens a session for each `withScope`. The Postgres policy itself is tested with the migration.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0327 (decisions 2, 3, 7 and 8); STA-2829.
 */
import { buildConfig } from "@stackra/config";
import type { Container } from "@stackra/container";
import type { ScopeRef } from "@stackra/contracts";
import { Database } from "@stackra/database";
import { isRefusal } from "@stackra/errors";
import { beforeEach, describe, expect, it } from "@stackra/testing";

import { ScopeConfig } from "#config/scope.config";
import { ScopeLabelInvalidError } from "#core/index";
import { seedScopeNode } from "#node/functions/seed-scope-node.function";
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

/** The paths of the open session, joined. */
const session = (): string => (open ?? []).join("|");

/** A node service over `rows` that records the session paths each read and insert ran in. */
function nodesOver(rows: Row[]): { service: ScopeNodeService; calls: string[] } {
  const calls: string[] = [];
  const service = {
    async findOne(where: { id?: string; scopePath?: string }): Promise<Row | null> {
      calls.push(`findOne ${where.id ?? where.scopePath} in ${session()}`);
      return (
        rows.find((row) =>
          where.id === undefined ? row.scopePath === where.scopePath : row.id === where.id,
        ) ?? null
      );
    },
    async update(where: { id: string }, data: { level: string }): Promise<void> {
      calls.push(`update ${where.id} to ${data.level} in ${session()}`);
      const at = rows.findIndex((row) => row.id === where.id);
      const held = rows[at];
      if (held !== undefined) rows[at] = { ...held, level: data.level };
    },
    async insert(row: Row): Promise<Row> {
      calls.push(`insert ${row.scopePath} at ${row.level} in ${session()}`);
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

const ROOT = { id: "scp_01j9z3k4m5n6p7q8r9s0t1v2w0", path: "platform" } as const;
const ID = "scp_01j9z3k4m5n6p7q8r9s0t1v2w3";
const NODE = { id: ID, label: "dev", level: "tenant", name: "Dev tenant" } as const;

beforeEach(() => {
  open = undefined;
});

describe(seedScopeNode, () => {
  it("adds the node under the parent once, with its id and level, in a session over the parent's path", async () => {
    const rows: Row[] = [];
    const { service, calls } = nodesOver(rows);
    const container = containerOf(
      new Map<unknown, unknown>([
        [ScopeNodeService, service],
        [Database, new SessionDatabase()],
      ]),
    );
    expect(await seedScopeNode(container, ROOT, NODE)).toEqual({ id: ID, path: "platform.dev" });
    expect(rows).toEqual([
      { id: ID, level: "tenant", name: "Dev tenant", scopePath: "platform.dev" },
    ]);
    expect(calls).toEqual([
      `findOne ${ID} in platform`,
      "findOne platform.dev in platform",
      "insert platform.dev at tenant in platform",
    ]);
    // a second boot finds the node by its id and adds nothing
    expect(await seedScopeNode(container, ROOT, NODE)).toEqual({ id: ID, path: "platform.dev" });
    expect(calls.slice(3)).toEqual([`findOne ${ID} in platform`]);
    expect(rows).toHaveLength(1);
    expect(open).toBeUndefined();
  });

  it("takes a suffix of the id when another node holds the label's path", async () => {
    const other = { id: "scp_01j9z3k4m5n6p7q8r9s0t1v2w9", scopePath: "platform.dev" } as const;
    const rows: Row[] = [{ ...other, level: "tenant", name: "Dev tenant" }];
    const { service } = nodesOver(rows);
    const container = containerOf(
      new Map<unknown, unknown>([
        [ScopeNodeService, service],
        [Database, new SessionDatabase()],
      ]),
    );
    expect(await seedScopeNode(container, ROOT, NODE)).toEqual({
      id: ID,
      path: "platform.dev_s0t1v2w3",
    });
    expect(rows).toHaveLength(2);
  });

  it("with no level named, takes the first level the declared levels allow under the parent's", async () => {
    const rows: Row[] = [
      { id: ROOT.id, scopePath: "platform", level: "platform", name: "Platform" },
    ];
    const { service } = nodesOver(rows);
    const bindings = new Map<unknown, unknown>([
      [ScopeNodeService, service],
      [Database, new SessionDatabase()],
    ]);
    const { level: _level, ...unleveled } = NODE;
    // no ScopeConfig: no level is allowed, so nothing is added
    expect(await seedScopeNode(containerOf(bindings), ROOT, unleveled)).toBeUndefined();
    bindings.set(ScopeConfig, buildConfig(ScopeConfig));
    expect(await seedScopeNode(containerOf(bindings), ROOT, unleveled)).toEqual({
      id: ID,
      path: "platform.dev",
    });
    expect(rows.at(-1)).toEqual({
      id: ID,
      level: "product",
      name: "Dev tenant",
      scopePath: "platform.dev",
    });
  });

  it("moves a held node to the level named, keeping its id and path", async () => {
    const rows: Row[] = [
      { id: ID, scopePath: "platform.dev", level: "product", name: "Dev scope" },
    ];
    const { service, calls } = nodesOver(rows);
    const container = containerOf(
      new Map<unknown, unknown>([
        [ScopeNodeService, service],
        [Database, new SessionDatabase()],
      ]),
    );
    expect(await seedScopeNode(container, ROOT, NODE)).toEqual({ id: ID, path: "platform.dev" });
    expect(rows).toEqual([
      { id: ID, scopePath: "platform.dev", level: "tenant", name: "Dev scope" },
    ]);
    expect(calls).toEqual([`findOne ${ID} in platform`, `update ${ID} to tenant in platform`]);
  });

  it("refuses a label that is not one path label", async () => {
    const { service, calls } = nodesOver([]);
    const container = containerOf(
      new Map<unknown, unknown>([
        [ScopeNodeService, service],
        [Database, new SessionDatabase()],
      ]),
    );
    for (const label of ["dev.one", "Dev", ""]) {
      // oxlint-disable-next-line no-await-in-loop -- reason: one label at a time, each refused before any read
      const refused = await seedScopeNode(container, ROOT, { ...NODE, label }).catch(
        (error: unknown) => error,
      );
      expect(isRefusal(refused, ScopeLabelInvalidError)).toBe(true);
    }
    expect(calls).toEqual([]);
  });

  it("adds nothing without a parent, an id, the node service or the database", async () => {
    const { service, calls } = nodesOver([]);
    const all: [unknown, unknown][] = [
      [ScopeNodeService, service],
      [Database, new SessionDatabase()],
    ];
    expect(await seedScopeNode(containerOf(new Map(all)), undefined, NODE)).toBeUndefined();
    expect(
      await seedScopeNode(containerOf(new Map(all)), ROOT, { ...NODE, id: undefined }),
    ).toBeUndefined();
    for (const missing of all) {
      const bindings = new Map(all.filter((binding) => binding !== missing));
      // oxlint-disable-next-line no-await-in-loop -- reason: one container at a time, each must add nothing
      expect(await seedScopeNode(containerOf(bindings), ROOT, NODE)).toBeUndefined();
    }
    expect(calls).toEqual([]);
  });
});
