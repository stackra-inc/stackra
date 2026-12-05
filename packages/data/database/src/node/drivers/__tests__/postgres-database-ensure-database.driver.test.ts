/**
 * Stackra file contract:
 * Purpose: unit test of `PostgresDatabaseDriver.connect`'s boot options (STA-3294, question 10): MikroORM is started
 *          with `ensureDatabase: false`, so boot never looks the database up in `pg_database` nor tries to create it.
 *          The engine's external dev Postgres gives the database another physical name behind its proxy, and the
 *          proxy refuses the create ("unknown database"), which crashed the app at boot before this option.
 * Boundary: test only; `MikroORM.init` is replaced by a spy that records its options and answers a stand-in with only
 *           what `connect` touches (`em.getDriver`), so no Postgres is reached. The active database is cleared after.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0014; STA-3294 (question 10: dev without Docker).
 */
import { MikroORM } from "@mikro-orm/postgresql";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { ACTIVE_DATABASE } from "#core/constants/active-database.constant";
import { PostgresDatabaseDriver } from "#node/drivers/postgres-database.driver";

afterEach(() => {
  vi.restoreAllMocks();
  ACTIVE_DATABASE.current = undefined;
});

describe("PostgresDatabaseDriver.connect", () => {
  it("starts MikroORM without the database check, so boot never queries pg_database or creates it", async () => {
    // A stand-in with only the entity manager's driver, which `connect` hands to the pool's gate.
    const standIn = { em: { name: "default", getDriver: () => ({}) } } as unknown as MikroORM;
    const init = vi.spyOn(MikroORM, "init").mockResolvedValue(standIn);

    const database = await PostgresDatabaseDriver.connect({
      url: "postgresql://app:secret@127.0.0.1:5432/example",
      entities: [],
    });

    expect(init).toHaveBeenCalledTimes(1);
    expect(init.mock.calls[0]?.[0]).toMatchObject({ ensureDatabase: false });
    expect(database.orm).toBe(standIn);
  });
});
