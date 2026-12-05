/**
 * Stackra file contract:
 * Purpose: unit tests of `devDatabaseAddress`, the four cases STA-3299 names and the edges around them: a set
 *          variable always wins (`DATABASE_DIRECT_URL` before `DATABASE_URL`) and is handed on as it is; the dev facts
 *          file's address is used next, then the running engine's (engine only); with nothing running there is one
 *          line saying to start `stackra dev` or set the variable; every line names its source and never holds the
 *          password; and another environment than `dev` is left as it was, with no line.
 * Boundary: test only; the facts, `--postgres` and engine sources are fakes, so no file, engine or daemon of the
 *           machine is read (the `--postgres` source's own cases are in `dev-postgres-database-url.function.test.ts`).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3299.
 */
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { devDatabaseAddress } from "#node/functions/dev-database-address.function";

/** An engine address with a password, as the engine's `db conn-uri` answers one. */
const ENGINE_URL = "postgresql://shop:engine-pw@127.0.0.1:9500/shop?sslmode=disable";

/** A facts address, as a dev Postgres the runway runs itself would have one. */
const FACTS_URL = "postgres://127.0.0.1:5432/shop";

/** Sources that find nothing, with spies so a test can see which were asked. */
function nothing() {
  return {
    env: {},
    facts: vi.fn(() => undefined),
    postgres: vi.fn(() => undefined),
    engine: vi.fn(() => undefined),
  };
}

describe(devDatabaseAddress, () => {
  it("lets a set variable win, hands nothing on, and names it with the password hidden", () => {
    const sources = {
      ...nothing(),
      env: { DATABASE_URL: "postgres://app:shell-pw@db.local:5432/shop" },
      facts: vi.fn(() => FACTS_URL),
      engine: vi.fn(() => ENGINE_URL),
    };
    const address = devDatabaseAddress("dev", "/repo/services/shop", sources);
    expect(address).toEqual({
      found: true,
      line: "db (dev): database from DATABASE_URL in the shell: postgres://***@db.local:5432/shop",
      env: {},
    });
    // The variable wins outright: neither the facts nor the engine is asked.
    expect(sources.facts).not.toHaveBeenCalled();
    expect(sources.engine).not.toHaveBeenCalled();
  });

  it("reads DATABASE_DIRECT_URL before DATABASE_URL, as the runner does, and ignores an empty one", () => {
    const both = devDatabaseAddress("dev", "/m", {
      ...nothing(),
      env: { DATABASE_DIRECT_URL: "postgres://direct/db", DATABASE_URL: "postgres://pooled/db" },
    });
    expect(both.line).toContain("DATABASE_DIRECT_URL");
    const empty = devDatabaseAddress("dev", "/m", {
      ...nothing(),
      env: { DATABASE_DIRECT_URL: "", DATABASE_URL: "postgres://pooled/db" },
    });
    expect(empty.line).toContain("from DATABASE_URL");
  });

  it("uses the dev facts file's address when no variable is set", () => {
    const sources = { ...nothing(), facts: vi.fn(() => FACTS_URL) };
    const address = devDatabaseAddress("dev", "/repo/services/shop", sources);
    expect(address).toEqual({
      found: true,
      line: `db (dev): database from the dev facts file (.stackra/dev/ports.json): ${FACTS_URL}`,
      env: { DATABASE_URL: FACTS_URL },
    });
    expect(sources.facts).toHaveBeenCalledWith("/repo/services/shop");
    expect(sources.engine).not.toHaveBeenCalled();
  });

  it("asks the running engine when the facts hold no address, and redacts its password", () => {
    const sources = { ...nothing(), engine: vi.fn(() => ENGINE_URL) };
    const address = devDatabaseAddress("dev", "/repo/services/shop", sources);
    expect(address).toEqual({
      found: true,
      line: "db (dev): database from the running engine: postgresql://***@127.0.0.1:9500/shop?sslmode=disable",
      env: { DATABASE_URL: ENGINE_URL },
    });
    expect(address.line).not.toContain("engine-pw");
    expect(sources.engine).toHaveBeenCalledWith("/repo/services/shop");
  });

  it("answers one line naming both fixes when nothing is running", () => {
    const address = devDatabaseAddress("dev", "/repo/services/shop", nothing());
    expect(address).toEqual({
      found: false,
      line: "db (dev): no dev database is running: start `stackra dev`, or set DATABASE_URL",
    });
    expect(address.line).not.toContain("\n");
  });

  it.each(["preview", "test", "staging", "production"])(
    "leaves %s as it was: no line, nothing handed on, no source asked",
    (environment) => {
      const sources = nothing();
      expect(devDatabaseAddress(environment, "/m", sources)).toEqual({
        found: true,
        line: undefined,
        env: {},
      });
      expect(sources.facts).not.toHaveBeenCalled();
      expect(sources.engine).not.toHaveBeenCalled();
    },
  );
});
