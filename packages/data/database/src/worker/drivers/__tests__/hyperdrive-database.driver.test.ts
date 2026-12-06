/**
 * Stackra file contract:
 * Purpose: unit tests of `HyperdriveDatabaseDriver` and `hyperdriveInvocation` on the real MikroORM pipeline over a
 *          recording wire: `connect` needs the binding and opens no socket; an invocation opens its own connections
 *          from the binding's connection string and closes them after; inside a transaction the timeouts are set with
 *          `set_config(..., true)` right after `begin`, then the scope settings (`is_local` true), then the work, then
 *          `commit`; a caller's own timeout is a `set local` after those; two concurrent invocations never share a
 *          connection; a wrapped `waitUntil` task keeps the invocation's connections open past the answer, an unwrapped
 *          straggler is refused once they closed, and a late wrapper opens fresh ones; a query outside an invocation
 *          is refused; the container's instance delegates; `connect` runs the entity functions `compileOrmFunctions`
 *          made and generates none, and a boot that would generate code (an `EvalError`, as workerd answers
 *          `new Function`) fails naming the fix; and `hyperdriveInvocation` refuses any other connected database.
 * Boundary: test only. The binding lookup is mocked, and MikroORM's per-invocation dialect is replaced by a recording
 *           Kysely driver (spied on `PostgreSqlConnection.createKyselyDialect` when it is given a connection string),
 *           so every statement the driver sends is seen in order and no Postgres runs. The base dialect (compiler,
 *           adapter) is MikroORM's own.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 3); `.agents/rules/tenancy.md`.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { EntitySchema, Utils } from "@mikro-orm/core";
import type { CompiledFunctions } from "@mikro-orm/core";
import { PostgreSqlConnection } from "@mikro-orm/postgresql";
import { Duration } from "@stackra/contracts";
import type { ScopeRef } from "@stackra/contracts";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { ACTIVE_DATABASE } from "#core/constants/active-database.constant";
import { Database } from "#core/ports/database.port";
import { compileOrmFunctions } from "#node/functions/compile-orm-functions.function";
import { HyperdriveDatabaseDriver } from "#worker/drivers/hyperdrive-database.driver";
import { hyperdriveInvocation } from "#worker/functions/hyperdrive-invocation.function";
import type { KyselyDialect } from "#worker/types/kysely-dialect.type";
import type { KyselyDriver } from "#worker/types/kysely-driver.type";

const worker = vi.hoisted(() => ({ bindings: {} as Record<string, unknown> }));

vi.mock("#worker/functions/worker-binding.function", () => ({
  workerBinding: (name: string) => worker.bindings[name],
}));

/** The Hyperdrive connection string the tests bind; made up. */
const CONNECTION_STRING = "postgres://app:secret@abc123.hyperdrive.local:5432/app";

const acme: ScopeRef = { id: "scp_01ja0000000000000000000001", path: "platform.acme" };

/** A tenant's note: the entity the compiled-functions cases connect with. */
class Note {
  declare id: number;

  declare scopeId: string;

  declare body: string;
}

const NoteSchema = new EntitySchema<Note>({
  class: Note,
  schema: "notes",
  tableName: "notes",
  properties: {
    id: { type: "integer", primary: true, autoincrement: true },
    scopeId: { type: "string" },
    body: { type: "string" },
  },
});

/** The temporary folders the compiled-functions cases wrote, removed after each test. */
const folders: string[] = [];

/** The default export of the module `source`, written to a file and imported, as a Worker bundle takes it. */
async function loadCompiled(source: string): Promise<CompiledFunctions> {
  const folder = mkdtempSync(join(tmpdir(), "stackra-orm-functions-"));
  folders.push(folder);
  const file = join(folder, "orm-functions.mjs");
  writeFileSync(file, source);
  const loaded = (await import(/* @vite-ignore */ pathToFileURL(file).href)) as {
    readonly default: CompiledFunctions;
  };
  return loaded.default;
}

/** The shipped `database.timeouts`. */
const TIMEOUTS = {
  statement: Duration.seconds(30),
  lock: Duration.seconds(10),
  idleInTransaction: Duration.minutes(1),
};

/** One invocation's connections: a recording Kysely driver over a single connection. */
class Wire {
  /** Every statement and transaction step, in order. */
  readonly log: string[] = [];

  /** The pg pool options the invocation opened its connections with. */
  readonly options: Record<string, unknown>;

  /** The one connection: records each statement, answers no rows. */
  readonly connection = {
    executeQuery: async (query: { readonly sql: string }) => {
      this.log.push(query.sql);
      return { rows: [] };
    },
  };

  /** The Kysely driver the invocation runs on. */
  readonly driver: KyselyDriver;

  /** Whether the invocation closed its connections. */
  destroyed = false;

  constructor(options: Record<string, unknown>) {
    this.options = options;
    const record = async (step: string) => {
      this.log.push(step);
    };
    this.driver = {
      init: async () => {},
      acquireConnection: async () => this.connection,
      beginTransaction: () => record("begin"),
      commitTransaction: () => record("commit"),
      rollbackTransaction: () => record("rollback"),
      savepoint: (_connection: unknown, name: string) => record(`savepoint ${name}`),
      rollbackToSavepoint: (_connection: unknown, name: string) => record(`rollback to ${name}`),
      releaseSavepoint: (_connection: unknown, name: string) => record(`release ${name}`),
      releaseConnection: async () => {},
      destroy: async () => {
        this.destroyed = true;
      },
    } as unknown as KyselyDriver;
  }
}

/** The wires the invocations opened, in order. */
let wires: Wire[] = [];

beforeEach(() => {
  wires = [];
  worker.bindings = { HYPERDRIVE: { connectionString: CONNECTION_STRING } };
  const original = PostgreSqlConnection.prototype.createKyselyDialect;
  vi.spyOn(PostgreSqlConnection.prototype, "createKyselyDialect").mockImplementation(function (
    this: PostgreSqlConnection,
    overrides,
  ) {
    // the base dialect (no connection string) is MikroORM's own: compiler and adapter, never a socket
    if (overrides.connectionString === undefined) return original.call(this, overrides);
    const wire = new Wire({ ...overrides });
    wires.push(wire);
    return { createDriver: () => wire.driver } as unknown as KyselyDialect;
  });
});

afterEach(async () => {
  const current = ACTIVE_DATABASE.current;
  if (current instanceof HyperdriveDatabaseDriver) await current.close();
  ACTIVE_DATABASE.current = undefined;
  vi.restoreAllMocks();
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

/** A connected driver over the `HYPERDRIVE` binding with the shipped timeouts and no entities. */
const connect = () =>
  HyperdriveDatabaseDriver.connect({ binding: "HYPERDRIVE", timeouts: TIMEOUTS, entities: [] });

describe("HyperdriveDatabaseDriver.connect", () => {
  it("refuses a Worker with no Hyperdrive binding by the configured name, without the credential", async () => {
    worker.bindings = {};
    await expect(connect()).rejects.toThrow(TypeError);
    await expect(connect()).rejects.toThrow('"HYPERDRIVE"');
    worker.bindings = { HYPERDRIVE: { id: "not hyperdrive" } };
    await expect(connect()).rejects.toThrow("not Hyperdrive");
    expect(wires).toEqual([]);
  });

  it("refuses a connection count that is not a whole number of at least 1", async () => {
    await expect(
      HyperdriveDatabaseDriver.connect({ binding: "HYPERDRIVE", connections: 0, entities: [] }),
    ).rejects.toThrow(RangeError);
  });

  it("becomes Database.current() and opens no connection", async () => {
    const driver = await connect();
    expect(Database.current()).toBe(driver);
    expect(wires).toEqual([]);
  });

  it("runs the entity functions compileOrmFunctions made, and generates none", async () => {
    const compiledFunctions = await loadCompiled(compileOrmFunctions([NoteSchema]).source);
    const created = vi.spyOn(Utils, "createFunction");
    const driver = await HyperdriveDatabaseDriver.connect({
      binding: "HYPERDRIVE",
      entities: [NoteSchema],
      compiledFunctions,
    });
    const note = driver.orm.em.fork().create(Note, { id: 1, scopeId: acme.id, body: "hello" });
    expect(note).toBeInstanceOf(Note);
    expect(created.mock.calls.length).toBeGreaterThan(0);
    // each function was looked up in the given set: none fell back to `new Function`, which Workers forbid
    for (const [, , given, key] of created.mock.calls)
      expect(key === undefined ? undefined : given?.[key]).toBeTypeOf("function");
  });

  it("refuses a boot that would generate code as a Worker does, naming the fix, with the EvalError as cause", async () => {
    // what workerd answers to `new Function` (Workers forbid code generation from strings)
    vi.spyOn(Utils, "createFunction").mockImplementation(() => {
      throw new EvalError("Code generation from strings disallowed for this context");
    });
    const boot = HyperdriveDatabaseDriver.connect({
      binding: "HYPERDRIVE",
      entities: [NoteSchema],
    });
    const refused: unknown = await boot.catch((error: unknown) => error);
    expect(refused).toBeInstanceOf(Error);
    expect((refused as Error).message).toMatch(/compileOrmFunctions/);
    expect((refused as Error).cause).toBeInstanceOf(EvalError);
    expect(ACTIVE_DATABASE.current).toBeUndefined();
  });
});

describe("HyperdriveDatabaseDriver.invocation", () => {
  it("opens the invocation's connections from the binding and closes them after", async () => {
    const driver = await connect();
    await driver.invocation(() => driver.em().execute("select 1"));
    expect(wires).toHaveLength(1);
    expect(wires[0]?.options).toMatchObject({
      connectionString: CONNECTION_STRING,
      max: 4,
      min: 0,
    });
    expect(wires[0]?.log).toEqual(["select 1"]);
    expect(wires[0]?.destroyed).toBe(true);
  });

  it("sets the timeouts and the scope transaction-locally, inside begin and before the work", async () => {
    const driver = await connect();
    await driver.invocation(() =>
      driver.withScope(acme, async () => {
        await driver.em().execute("select 1");
      }),
    );
    const log = wires[0]?.log ?? [];
    expect(log).toHaveLength(5);
    expect(log[0]).toBe("begin");
    expect(log[1]).toContain("set_config('statement_timeout', '30000', true)");
    expect(log[1]).toContain("set_config('lock_timeout', '10000', true)");
    expect(log[1]).toContain("set_config('idle_in_transaction_session_timeout', '60000', true)");
    expect(log[2]).toContain(`set_config('app.scope_id', '${acme.id}', true)`);
    expect(log[2]).toContain("set_config('app.scope_path', 'platform.acme', true)");
    expect(log[2]).toContain("set_config('app.scope_paths', 'platform.acme', true)");
    expect(log[3]).toBe("select 1");
    expect(log[4]).toBe("commit");
    expect(log.join("\n")).not.toMatch(/^set (?!local)/m);
  });

  it("puts a caller's own timeout after the configured ones, still local to the transaction", async () => {
    const driver = await connect();
    await driver.invocation(() =>
      driver.transaction(() => driver.em().execute("select 2"), {
        timeout: Duration.parse("250ms"),
      }),
    );
    const log = wires[0]?.log ?? [];
    expect(log[0]).toBe("begin");
    expect(log[1]).toContain("set_config('statement_timeout'");
    expect(log.slice(2)).toEqual(["set local statement_timeout = 250", "select 2", "commit"]);
  });

  it("rolls back and still closes the connections when the work throws", async () => {
    const driver = await connect();
    await expect(
      driver.invocation(() =>
        driver.transaction(async () => {
          await driver.em().execute("select 3");
          throw new Error("refused");
        }),
      ),
    ).rejects.toThrow("refused");
    expect(wires[0]?.log.at(-1)).toBe("rollback");
    expect(wires[0]?.destroyed).toBe(true);
  });

  it("never lets two concurrent invocations share a connection", async () => {
    const driver = await connect();
    let release: (() => void) | undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const first = driver.invocation(async () => {
      await held;
      await driver.em().execute("select 'first'");
    });
    await driver.invocation(() => driver.em().execute("select 'second'"));
    expect(wires).toHaveLength(2);
    expect(wires[1]?.destroyed).toBe(true);
    expect(wires[0]?.destroyed).toBe(false);
    release?.();
    await first;
    expect(wires[0]?.log).toEqual(["select 'first'"]);
    expect(wires[1]?.log).toEqual(["select 'second'"]);
    expect(wires[0]?.destroyed).toBe(true);
  });

  it("runs a nested invocation in the running one's connections", async () => {
    const driver = await connect();
    await driver.invocation(() => driver.invocation(() => driver.em().execute("select 4")));
    expect(wires).toHaveLength(1);
  });

  it("keeps the connections open for a waitUntil task wrapped in a nested invocation, past the answer", async () => {
    const driver = await connect();
    let release: (() => void) | undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    let task: Promise<unknown> | undefined;
    // the entry's shape: the answer returns while ctx.waitUntil(hyperdriveInvocation(task)) is still running
    await driver.invocation(async () => {
      task = hyperdriveInvocation(async () => {
        await held;
        await driver.em().execute("select 'after the answer'");
      });
      await driver.em().execute("select 'answer'");
    });
    expect(wires).toHaveLength(1);
    expect(wires[0]?.destroyed).toBe(false);
    release?.();
    await task;
    expect(wires[0]?.log).toEqual(["select 'answer'", "select 'after the answer'"]);
    expect(wires[0]?.destroyed).toBe(true);
  });

  it("refuses an unwrapped query that outlives its invocation, and opens fresh connections for a late wrapper", async () => {
    const driver = await connect();
    let open: (() => void) | undefined;
    const later = new Promise<void>((resolve) => {
      open = resolve;
    });
    let straggler: Promise<unknown> | undefined;
    let lateTask: Promise<unknown> | undefined;
    await driver.invocation(async () => {
      // continuations keep this invocation's async context, and run only after its connections closed
      straggler = later.then(() => driver.em().execute("select 'straggler'"));
      lateTask = later.then(() =>
        hyperdriveInvocation(() => driver.em().execute("select 'late task'")),
      );
    });
    expect(wires[0]?.destroyed).toBe(true);
    open?.();
    await expect(straggler).rejects.toThrow("after its invocation closed its connections");
    await lateTask;
    expect(wires[0]?.log).toEqual([]);
    expect(wires).toHaveLength(2);
    expect(wires[1]?.log).toEqual(["select 'late task'"]);
    expect(wires[1]?.destroyed).toBe(true);
  });

  it("refuses a query outside an invocation", async () => {
    const driver = await connect();
    await expect(driver.em().execute("select 5")).rejects.toThrow("outside an invocation");
    expect(wires).toEqual([]);
  });
});

describe("HyperdriveDatabaseDriver built by the container", () => {
  it("throws before the boot connected, then stands for the connected database", async () => {
    const container = new HyperdriveDatabaseDriver();
    expect(() => container.em()).toThrow("not connected");
    const connected = await connect();
    await container.invocation(() => container.em().execute("select 6"));
    expect(wires[0]?.log).toEqual(["select 6"]);
    expect(container.orm).toBe(connected.orm);
    await container.close();
    expect(() => Database.current()).toThrow();
  });
});

describe("hyperdriveInvocation", () => {
  it("runs the work in the connected Hyperdrive database's invocation", async () => {
    const driver = await connect();
    await hyperdriveInvocation(() => driver.em().execute("select 7"));
    expect(wires[0]?.log).toEqual(["select 7"]);
    expect(wires[0]?.destroyed).toBe(true);
  });

  it("refuses another connected database", () => {
    ACTIVE_DATABASE.current = { em: () => ({}) } as unknown as Database;
    expect(() => hyperdriveInvocation(async () => 1)).toThrow(TypeError);
  });
});
