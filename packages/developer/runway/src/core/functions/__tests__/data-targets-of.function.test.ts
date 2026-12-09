/**
 * Stackra file contract:
 * Purpose: unit tests of `dataTargetsOf` (STA-3842): one target per cluster that an environment's `figentra-data`
 *          resources name, with those resources in declaration order; another engine, another kind and a resource that
 *          names no cluster for the environment are not targets; an invalid `data` block fails naming its path.
 * Boundary: test only; pure, on root runways built in memory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0544 (decisions 6 and 8); STA-3842.
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { PAY_MAIN_BLOCK } from "#core/functions/__tests__/fixtures/data-eu-main.fixture";
import { dataTargetsOf } from "#core/functions/data-targets-of.function";
import type { RootRunway } from "#core/types/root-runway.type";

/** A root runway with `resources`. */
const rootWith = (resources: Record<string, unknown>): RootRunway =>
  ({ project: "pay", resources }) as unknown as RootRunway;

/** A `figentra-data` resource placed per environment by `cluster`. */
const database = (cluster: Record<string, string>) => ({
  kind: "postgres",
  engine: "figentra-data",
  data: { ...PAY_MAIN_BLOCK, cluster },
});

describe("dataTargetsOf", () => {
  it("gives one target per cluster the environment names, with its resources in declaration order", () => {
    const root = rootWith({
      "payments-db": database({ staging: "eu-main", production: "eu-main" }),
      "ledger-db": database({ production: "eu-ledger" }),
      "checkout-db": database({ staging: "eu-main", production: "eu-main" }),
      "legacy-db": { kind: "postgres", engine: "rds" },
      sessions: { kind: "cache" },
    });
    expect(dataTargetsOf(root, "production")).toEqual([
      {
        id: "production/data/eu-main",
        environment: "production",
        cluster: "eu-main",
        resources: ["payments-db", "checkout-db"],
      },
      {
        id: "production/data/eu-ledger",
        environment: "production",
        cluster: "eu-ledger",
        resources: ["ledger-db"],
      },
    ]);
    expect(dataTargetsOf(root, "staging")).toEqual([
      {
        id: "staging/data/eu-main",
        environment: "staging",
        cluster: "eu-main",
        resources: ["payments-db", "checkout-db"],
      },
    ]);
    expect(dataTargetsOf(root, "dev")).toEqual([]);
    expect(dataTargetsOf(rootWith({}), "production")).toEqual([]);
  });

  it("fails on an invalid data block, naming its path", () => {
    const root = rootWith({
      "main-db": {
        ...database({ production: "eu-main" }),
        data: { ...PAY_MAIN_BLOCK, hyperdrive: { enabled: true, caching: true } },
      },
    });
    expect(() => dataTargetsOf(root, "production")).toThrow(RunwayInvalidError);
    expect(() => dataTargetsOf(root, "production")).toThrow(
      /runway\.yaml resources\.main-db\.data/,
    );
  });
});
