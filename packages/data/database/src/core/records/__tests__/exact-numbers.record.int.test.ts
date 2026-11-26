/**
 * Stackra file contract:
 * Purpose: integration test of the exact number kinds on a real Postgres (STA-1414): a model whose `Decimal` and
 *          `bigint` fields carry the column types gen writes (`ExactDecimalType`, `BigIntegerType`) persists and loads
 *          a decimal past a double's precision and both ends of the signed 64-bit range unchanged through `t.decimal`
 *          and `t.bigint` columns, flushes an update that changes only digits past a double's precision (and none
 *          for the column's padded read of the same value), refuses a float before it reaches the column, and the
 *          same `numeric` column read through the float type gen used to write for an `@Num` number loses the digits.
 * Boundary: integration tier (`.int`): needs Docker for Testcontainers.
 * Runtime: node (vitest)
 * Governing contract: ADR 0133 (decision 2, as amended 2026-11-26); ADR 0159; ADR 0182; ADR 0269; STA-1414.
 */
import { EntitySchema } from "@mikro-orm/core";
import type { Decimal } from "@stackra/contracts";
import { BigIntegerType, ExactDecimalType } from "@stackra/model";
import { describe, expect, it } from "@stackra/testing";

import { Migration } from "#core/bases/migration.base";
import { compileMigration } from "#core/functions/compile-migration.function";
import type { Blueprint } from "#core/types/blueprint.type";
import type { SchemaBuilder } from "#core/types/schema-builder.type";
import { usePostgres } from "#testing/use-postgres";

/** A ledger line as a model declares it: exact numbers only. */
class LedgerLine {
  id!: string;

  rate!: Decimal;

  discount!: Decimal | null;

  position!: bigint;
}

/** The same rows (a view of the table) read through the float type a `@Num` number maps to. */
class LedgerLineAsFloat {
  id!: string;

  rate!: number;
}

/** The metadata gen writes for `LedgerLine` (`emitEntities`). */
const LedgerLineSchema = new EntitySchema<LedgerLine>({
  class: LedgerLine,
  schema: "ledger",
  tableName: "ledger_lines",
  properties: {
    id: { type: "string", primary: true },
    rate: { type: ExactDecimalType },
    discount: { type: ExactDecimalType, nullable: true },
    position: { type: BigIntegerType },
  },
});

/** What gen wrote for a `@Num` number over the same column before STA-1414 reported the pairing. */
const LedgerLineAsFloatSchema = new EntitySchema<LedgerLineAsFloat>({
  class: LedgerLineAsFloat,
  schema: "ledger",
  tableName: "ledger_lines_as_float",
  properties: {
    id: { type: "string", primary: true },
    rate: { type: "double" },
  },
});

class CreateLedgerLinesMigration extends Migration {
  up(schema: SchemaBuilder): void {
    schema.create("ledger_lines", (t: Blueprint) => {
      t.string("id", 33).notNull().comment("The line's id.");
      t.primary(["id"]);
      t.decimal("rate", 38, 9).notNull().comment("An exact rate.");
      t.decimal("discount", 38, 9).nullable().comment("An optional exact discount.");
      t.bigint("position").notNull().comment("A ledger position past 2^53.");
    });
    // The same rows under a second name, so a second entity can read the column through the float type.
    schema.sql(
      "create view ledger.ledger_lines_as_float as select id, rate from ledger.ledger_lines",
      {
        inverse: "drop view ledger.ledger_lines_as_float",
      },
    );
  }
}

const postgres = usePostgres({
  entities: [LedgerLineSchema, LedgerLineAsFloatSchema],
  migrations: [
    compileMigration(CreateLedgerLinesMigration, { schema: "ledger", createsSchema: true }),
  ],
});

let written = 0;

/** Writes `line` through the ORM under a fresh id; returns the id. */
async function write(line: Omit<LedgerLine, "id">): Promise<string> {
  written += 1;
  const id = `led_${written}`;
  await postgres.database.transaction(async () => {
    const em = postgres.database.em();
    em.create(LedgerLine, { id, ...line });
    await em.flush();
  });
  return id;
}

/** Writes `line` through the ORM and reads it back in a fresh context. */
async function roundTrip(line: Omit<LedgerLine, "id">): Promise<LedgerLine> {
  const id = await write(line);
  return postgres.database.transaction(async () =>
    postgres.database.em().fork().findOneOrFail(LedgerLine, { id }),
  );
}

describe("exact numbers on Postgres (STA-1414)", () => {
  it("keeps a decimal past a double's precision and a bigint past 2^53 unchanged", async () => {
    const loaded = await roundTrip({
      rate: "12345678901234567890.123456789",
      discount: null,
      position: 9_007_199_254_740_993n,
    });
    expect(loaded.rate).toBe("12345678901234567890.123456789");
    expect(loaded.discount).toBeNull();
    expect(loaded.position).toBe(9_007_199_254_740_993n);
    expect(typeof loaded.position).toBe("bigint");
  });

  it("keeps both ends of the signed 64-bit range and a scaled negative decimal", async () => {
    const top = await roundTrip({
      rate: "0.000000001",
      discount: "-0.05",
      position: 2n ** 63n - 1n,
    });
    expect(top.position).toBe(9_223_372_036_854_775_807n);
    expect(top.rate).toBe("0.000000001");
    // Postgres pads the fraction to the column's scale; the text stays exact.
    expect(top.discount).toBe("-0.050000000");
    const bottom = await roundTrip({ rate: "1", discount: null, position: -(2n ** 63n) });
    expect(bottom.position).toBe(-9_223_372_036_854_775_808n);
  });

  it("flushes an update that changes only digits past a double's precision", async () => {
    const id = await write({
      rate: "12345678901234567890.123456789",
      discount: "0.5",
      position: 9_007_199_254_740_993n,
    });
    await postgres.database.transaction(async () => {
      const em = postgres.database.em().fork();
      const line = await em.findOneOrFail(LedgerLine, { id });
      // the column reads the discount back padded to its scale: the same decimal, so no change of its own
      expect(line.discount).toBe("0.500000000");
      line.discount = "0.5";
      line.rate = "12345678901234567890.123456780";
      line.position = 9_007_199_254_740_995n;
      await em.flush();
    });
    const loaded = await postgres.database.transaction(async () =>
      postgres.database.em().fork().findOneOrFail(LedgerLine, { id }),
    );
    expect(loaded.rate).toBe("12345678901234567890.123456780");
    expect(loaded.position).toBe(9_007_199_254_740_995n);
    expect(loaded.discount).toBe("0.500000000");
  });

  it("refuses a float before it reaches the column", async () => {
    await expect(
      roundTrip({ rate: 0.1 as unknown as Decimal, discount: null, position: 1n }),
    ).rejects.toThrow(/not plain decimal text/);
  });

  it("loses the digits when the same numeric column is read as a float, which db diff now reports", async () => {
    const id = await write({
      rate: "12345678901234567890.123456789",
      discount: null,
      position: 1n,
    });
    const asFloat = await postgres.database.transaction(async () =>
      postgres.database.em().fork().findOneOrFail(LedgerLineAsFloat, { id }),
    );
    expect(String(asFloat.rate)).not.toBe("12345678901234567890.123456789");
  });
});
