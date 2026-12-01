/**
 * Stackra file contract:
 * Purpose: unit test of the container's `PostgresDatabaseDriver` (STA-2868): an instance built with no MikroORM, as the
 *          container builds the `Database` port's driver from the generated wiring, answers the MikroORM of the
 *          database the boot connected and forks its entity manager; before anything connected it throws a message
 *          that names the boot, its `detached()` answers `undefined` rather than throwing, and its `close()` closes
 *          the connected database.
 * Boundary: test only; the connected driver wraps a stand-in MikroORM with only what these calls touch, set as the
 *           active database and cleared after each test.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0014; STA-2868.
 */
import type { MikroORM } from "@mikro-orm/postgresql";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { ACTIVE_DATABASE } from "#core/constants/active-database.constant";
import { PostgresDatabaseDriver } from "#node/drivers/postgres-database.driver";

/** A stand-in MikroORM: an entity manager that forks to `forked`, and a `close`. */
function standIn(forked: object): MikroORM {
  return {
    em: { name: "default", fork: () => forked, getDriver: () => ({}) },
    close: vi.fn(async () => {}),
  } as unknown as MikroORM;
}

describe("PostgresDatabaseDriver built by the container", () => {
  afterEach(() => {
    ACTIVE_DATABASE.current = undefined;
  });

  it("answers the connected database's MikroORM and entity manager", () => {
    const forked = { forked: true };
    const orm = standIn(forked);
    ACTIVE_DATABASE.current = new PostgresDatabaseDriver(orm);
    const container = new PostgresDatabaseDriver();
    expect(container.orm).toBe(orm);
    expect(container.em()).toBe(forked);
  });

  it("throws, naming the boot, before a database is connected", () => {
    const container = new PostgresDatabaseDriver();
    expect(() => container.em()).toThrow(/boot \(PostgresDatabaseDriver.connect\)/);
    expect(container.detached()).toBeUndefined();
  });

  it("closes the connected database", async () => {
    const orm = standIn({});
    ACTIVE_DATABASE.current = new PostgresDatabaseDriver(orm);
    await new PostgresDatabaseDriver().close();
    expect(orm.close).toHaveBeenCalledWith(true);
    expect(ACTIVE_DATABASE.current).toBeUndefined();
  });
});
