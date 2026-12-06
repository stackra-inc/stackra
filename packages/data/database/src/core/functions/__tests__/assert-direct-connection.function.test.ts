/**
 * Stackra file contract:
 * Purpose: unit tests of `assertDirectConnection`: a direct URL passes; a host under a configured pooled suffix, a
 *          pooler query option and a string that is not a Postgres URL are refused with a `RangeError` that names the
 *          host or option and never the password.
 * Boundary: test only; every URL is made up.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 3).
 */
import { describe, expect, it } from "@stackra/testing";

import { assertDirectConnection } from "#core/functions/assert-direct-connection.function";

/** The shipped default of `database.hyperdrive.pooledHosts`. */
const POOLED = [".hyperdrive.local"] as const;

describe("assertDirectConnection", () => {
  it.each([
    "postgres://app:secret@db.internal:5432/app",
    "postgresql://app@10.0.0.4/app?sslmode=require",
    "postgres:///app?host=/run/postgresql",
    "postgres://app@db.internal/app?pgbouncer=false",
    // a host that only contains the suffix text is not under it
    "postgres://app@hyperdrive.local.example.com/app",
  ])("lets the direct URL %s through", (url) => {
    expect(() => assertDirectConnection(url, POOLED)).not.toThrow();
  });

  it.each([
    ["postgres://app:secret@abc123.hyperdrive.local:5432/app", "abc123.hyperdrive.local"],
    ["postgres://app:secret@ABC.HYPERDRIVE.LOCAL/app", "abc.hyperdrive.local"],
    ["postgres://app:secret@hyperdrive.local/app", "hyperdrive.local"],
  ])("refuses the pooled host of %s", (url, host) => {
    expect(() => assertDirectConnection(url, POOLED)).toThrow(RangeError);
    expect(() => assertDirectConnection(url, POOLED)).toThrow(host);
    expect(() => assertDirectConnection(url, POOLED)).not.toThrow("secret");
  });

  it("takes the pooled hosts from the caller, with or without a leading dot", () => {
    const url = "postgres://app:secret@ep-1-pooler.neon.example/app";
    expect(() => assertDirectConnection(url, POOLED)).not.toThrow();
    expect(() => assertDirectConnection(url, ["neon.example"])).toThrow(RangeError);
    expect(() => assertDirectConnection(url, [".neon.example"])).toThrow(RangeError);
    expect(() => assertDirectConnection(url, [""])).not.toThrow();
  });

  it("checks the host of a socket-path URL", () => {
    expect(() =>
      assertDirectConnection("postgres:///app?host=pool.hyperdrive.local", POOLED),
    ).toThrow(RangeError);
  });

  it.each([
    ["postgres://app:secret@db.internal/app?pgbouncer=true", "pgbouncer"],
    ["postgres://app:secret@db.internal/app?PgBouncer=1", "PgBouncer"],
    ["postgres://app:secret@db.internal/app?pool_mode=transaction", "pool_mode"],
    ["postgres://app:secret@db.internal/app?pooler=supavisor", "pooler"],
  ])("refuses the pooler option of %s", (url, option) => {
    expect(() => assertDirectConnection(url, POOLED)).toThrow(RangeError);
    expect(() => assertDirectConnection(url, POOLED)).toThrow(option);
    expect(() => assertDirectConnection(url, POOLED)).not.toThrow("secret");
  });

  it("refuses a string that is not a Postgres URL without repeating it", () => {
    expect(() => assertDirectConnection("host=db user=app password=secret", POOLED)).toThrow(
      RangeError,
    );
    expect(() => assertDirectConnection("host=db user=app password=secret", POOLED)).not.toThrow(
      "secret",
    );
    expect(() => assertDirectConnection("mysql://app:secret@db/app", POOLED)).toThrow("mysql:");
  });
});
