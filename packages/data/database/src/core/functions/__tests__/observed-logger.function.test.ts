/**
 * Stackra file contract:
 * Purpose: unit tests of `observedLogger`, `tallyQueries` and `queryOverrun`: each logged statement counts in every
 *          running frame by shape, transaction control is skipped, observers get a value-free sample and a throwing
 *          observer is ignored, and an overrun names the count and the repeated shapes; the ORM's output goes through
 *          the `Logger` port with the statement's shape only, never to its console writer (STA-3957).
 * Boundary: test only; statements are fed to the logger as MikroORM's connection would, no database runs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); data-layer gaps scale-performance 7 and 8 (STA-1400); ADR 0147
 *                     (amendment 2026-12-09, STA-3957).
 */
import { Logger } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { QueryObserver } from "#contracts/ports/query-observer.port";
import type { QuerySample } from "#contracts/types/query-sample.type";
import { observedLogger } from "#core/functions/observed-logger.function";
import { queryOverrun } from "#node/functions/query-overrun.function";
import { tallyQueries } from "#node/functions/tally-queries.function";

/** An observer that keeps every sample. */
class KeepingObserver extends QueryObserver {
  readonly samples: QuerySample[] = [];

  override observe(sample: QuerySample): void {
    this.samples.push(sample);
  }
}

/** An observer that always throws. */
class ThrowingObserver extends QueryObserver {
  override observe(): void {
    throw new Error("broken");
  }
}

const writer = (): void => undefined;

/** A logger that keeps every line. */
class KeepingLogger extends Logger {
  readonly lines: [string, string, Readonly<Record<string, unknown>> | undefined][] = [];

  debug(event: string, fields?: Readonly<Record<string, unknown>>): void {
    this.lines.push(["debug", event, fields]);
  }

  info(event: string, fields?: Readonly<Record<string, unknown>>): void {
    this.lines.push(["info", event, fields]);
  }

  warn(event: string, fields?: Readonly<Record<string, unknown>>): void {
    this.lines.push(["warn", event, fields]);
  }

  error(event: string, fields?: Readonly<Record<string, unknown>>): void {
    this.lines.push(["error", event, fields]);
  }
}

describe("observedLogger", () => {
  it("counts each statement by shape in every running frame, skipping transaction control", async () => {
    const logger = observedLogger({ writer }, []);
    const outer = await tallyQueries(async () => {
      logger.logQuery({ query: "begin" });
      logger.logQuery({ query: `select * from "orders" where id = $1` });
      const inner = await tallyQueries(async () => {
        logger.logQuery({ query: `select * from "variants" where id = $1` });
        logger.logQuery({ query: `select * from "variants" where id = $1` });
      });
      logger.logQuery({ query: "commit" });
      return inner.tally;
    });
    expect(outer.output.queries).toBe(2);
    expect(outer.tally.queries).toBe(3);
    expect(outer.tally.shapes.get(`select * from "variants" where id = ?`)).toBe(2);
  });

  it("hands observers a sample without values and ignores one that throws", () => {
    const keeping = new KeepingObserver();
    const logger = observedLogger({ writer }, [new ThrowingObserver(), keeping]);
    logger.logQuery({
      query: `update "orders" set note = 'secret' where id = $1`,
      took: 12,
      affected: 1,
      connection: { type: "read" },
    });
    expect(keeping.samples).toEqual([
      {
        statement: `update "orders" set note = ? where id = ?`,
        verb: "update",
        table: "orders",
        durationMs: 12,
        rows: 1,
        failed: false,
        replica: true,
      },
    ]);
  });

  it("counts nothing outside a frame", () => {
    const keeping = new KeepingObserver();
    observedLogger({ writer }, [keeping]).logQuery({ query: "select 1", level: "error" });
    expect(keeping.samples[0]?.failed).toBe(true);
  });
});

describe("observedLogger output (STA-3957)", () => {
  it("logs a debug statement through the Logger as its shape, never its values, and never writes the console", () => {
    const printed: string[] = [];
    const logger = new KeepingLogger();
    const orm = observedLogger(
      { writer: (line) => printed.push(line), debugMode: true },
      [],
      logger,
    );
    orm.logQuery({ query: `select * from "users" where email = 'canary@example.test'`, took: 3 });
    orm.logQuery({ query: `insert into "keys" ("token") values ('canary-token')`, level: "error" });
    expect(printed).toEqual([]);
    expect(JSON.stringify(logger.lines)).not.toContain("canary");
    expect(logger.lines.map(([level, event]) => `${level} ${event}`)).toEqual([
      "debug database.query",
      "error database.query",
    ]);
    expect(logger.lines[0]?.[2]).toMatchObject({
      statement: `select * from "users" where email = ?`,
      table: "users",
      durationMs: 3,
    });
  });

  it("routes the ORM's own messages by level, without colour codes", () => {
    const logger = new KeepingLogger();
    const orm = observedLogger({ writer, debugMode: true }, [], logger);
    orm.log("discovery", "\u001B[32mfound 3 entities\u001B[39m");
    orm.warn("deprecated", "an option is deprecated");
    expect(logger.lines).toEqual([
      ["debug", "database.orm_message", { namespace: "discovery", message: "found 3 entities" }],
      [
        "warn",
        "database.orm_message",
        { namespace: "deprecated", message: "an option is deprecated" },
      ],
    ]);
  });

  it("logs no statement outside debug mode, and nothing at all without a Logger", () => {
    const quiet = new KeepingLogger();
    observedLogger({ writer }, [], quiet).logQuery({ query: "select 1" });
    expect(quiet.lines).toEqual([]);
    const printed: string[] = [];
    const orm = observedLogger({ writer: (line) => printed.push(line), debugMode: true }, []);
    orm.logQuery({ query: "select 1" });
    orm.log("info", "hello");
    expect(printed).toEqual([]);
  });

  it("ignores a Logger that throws", () => {
    const broken = new KeepingLogger();
    broken.debug = () => {
      throw new Error("broken");
    };
    const orm = observedLogger({ writer, debugMode: true }, [], broken);
    expect(() => orm.logQuery({ query: "select 1" })).not.toThrow();
  });
});

describe("queryOverrun", () => {
  it("names the count over the budget and each shape over the repeats", async () => {
    const logger = observedLogger({ writer }, []);
    const { tally } = await tallyQueries(async () => {
      for (let i = 0; i < 3; i += 1)
        logger.logQuery({ query: `select * from "lines" where id = ${i}` });
    });
    expect(queryOverrun(tally, 5, 3)).toBeUndefined();
    expect(queryOverrun(tally, 2, 3)?.message).toBe("ran 3 statements, budget 2");
    expect(queryOverrun(tally, undefined, 2)?.repeated).toEqual([
      [`select * from "lines" where id = ?`, 3],
    ]);
  });
});
