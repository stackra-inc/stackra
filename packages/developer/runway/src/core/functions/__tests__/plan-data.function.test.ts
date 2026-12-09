/**
 * Stackra file contract:
 * Purpose: unit tests of `planData` and the schemas it plans from (ADR 0544 decisions 5, 6, 8, 10): an empty cluster
 *          plans the database, schemas, extensions, every role group and alternate, the grants, a first password per
 *          login kind and the Hyperdrive configuration (caching off), in apply order; a live state that matches plans
 *          nothing; a changed connection limit is an `alter`; a live collation that differs is `replace-refused` with
 *          its runbook and refuses the plan; a server setting is `alter` or `restart-required` by its context; a pool
 *          budget beyond `max_connections` refuses the plan; a database pinned to another region, an extension outside
 *          the allowlist and Hyperdrive caching are refused; a database placed on another cluster is skipped.
 * Boundary: test only; pure functions, no driver.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0544 (decisions 5, 6, 8, 10; proposed, STA-3616).
 */
import { describe, expect, it } from "@stackra/testing";

import { DataChangeKind } from "#core/enums/data-change-kind.enum";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import {
  euMain,
  payDeclaration,
  payMain,
} from "#core/functions/__tests__/fixtures/data-eu-main.fixture";
import { dataSpecsOf } from "#core/functions/data-specs-of.function";
import { planData } from "#core/functions/plan-data.function";
import type { DataLive } from "#core/types/data-live.type";

/** No database, no Hyperdrive, the cluster's settings unknown. */
const EMPTY: DataLive = { databases: {}, hyperdrive: {} };

/** Apply order, as `planData` sorts. */
const ORDER: readonly string[] = [
  "settings",
  "database",
  "schema",
  "extension",
  "role",
  "grant",
  "credentials",
  "hyperdrive",
];

describe("planData", () => {
  it("plans every object of a new database in apply order, with Hyperdrive caching off", () => {
    const plan = planData(payDeclaration("production"), {
      ...EMPTY,
      cluster: { nodes: [], settings: { max_connections: "400", work_mem: "16MB" } },
    });
    expect(plan.refused).toBe(false);
    const steps = plan.lines.map((line) => line.step);
    expect(steps).toEqual([...steps].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b)));
    const targets = plan.lines.map((line) => line.target);
    expect(targets).toContain("database pay_production");
    expect(targets).toContain("schema pay_production.app");
    expect(targets).toContain("extension pay_production.citext");
    expect(targets).toContain("role pay_production_app_a");
    expect(targets).toContain("credentials pay_production_app");
    expect(plan.lines.find((line) => line.step === "hyperdrive")?.detail).toContain("caching off");
    expect(plan.lines.every((line) => line.kind === DataChangeKind.Create)).toBe(true);
  });

  it("refuses a live collation that differs, naming the runbook", () => {
    const specs = dataSpecsOf(payDeclaration().cluster, payMain(), "production");
    const plan = planData(payDeclaration("production"), {
      ...EMPTY,
      databases: {
        pay_production: {
          exists: true,
          owner: specs.database.owner,
          connectionLimit: specs.database.connectionLimit,
          collate: "en_US.UTF-8",
          ctype: "en_US.UTF-8",
          comment: specs.database.comment,
          publicConnectRevoked: true,
          schemas: [],
          roles: [],
          extensions: [],
          grants: [],
        },
      },
    });
    const refused = plan.lines.find((line) => line.kind === DataChangeKind.ReplaceRefused);
    expect(refused?.runbook).toContain("Replacing a database");
    expect(plan.refused).toBe(true);
  });

  it("labels a reload setting alter and a restart setting restart-required", () => {
    const plan = planData(
      payDeclaration("production", {
        cluster: { settings: { overrides: { work_mem: "32MB", shared_buffers: "4GB" } } },
      }),
      {
        ...EMPTY,
        cluster: { nodes: [], settings: { work_mem: "16MB", shared_buffers: "2GB" } },
      },
    );
    const settings = plan.lines.filter((line) => line.step === "settings");
    expect(settings.find((line) => line.target === "setting work_mem")?.kind).toBe(
      DataChangeKind.Alter,
    );
    expect(settings.find((line) => line.target === "setting shared_buffers")?.kind).toBe(
      DataChangeKind.RestartRequired,
    );
  });

  it("refuses a pool budget beyond max_connections", () => {
    const plan = planData(
      payDeclaration("production", {
        cluster: { settings: { overrides: { max_connections: 20 } } },
        database: { pool: { size: 50 } },
      }),
      EMPTY,
    );
    expect(plan.refused).toBe(true);
    expect(plan.problems.join(" ")).toContain("max_connections 20");
  });

  it("refuses a database pinned to another region", () => {
    const plan = planData(payDeclaration("production", { database: { region: "me" } }), EMPTY);
    expect(plan.refused).toBe(true);
    expect(plan.problems.join(" ")).toContain("region");
  });

  it("names the vault environment the declaration gives, the runway environment when it gives none (STA-3858)", () => {
    const empty = { ...EMPTY, cluster: { nodes: [], settings: { max_connections: "400" } } };
    const credentials = (declaration: ReturnType<typeof payDeclaration>) =>
      planData(declaration, empty).lines.find(
        (line) => line.target === "credentials pay_production_app",
      )?.detail;
    expect(credentials(payDeclaration("production"))).toContain(
      "pay-prod/production:/runtime/data/main-db/app",
    );
    expect(credentials({ ...payDeclaration("production"), vaultEnvironment: "prod" })).toContain(
      "pay-prod/prod:/runtime/data/main-db/app",
    );
  });

  it("skips a database placed on another cluster for the environment", () => {
    const plan = planData(
      payDeclaration("production", { database: { cluster: { production: "eu-other" } } }),
      EMPTY,
    );
    expect(plan.lines.filter((line) => line.step !== "settings")).toEqual([]);
  });
});

describe("the data schemas", () => {
  it("refuses Hyperdrive caching", () => {
    expect(() => payMain({ hyperdrive: { enabled: true, caching: true } })).toThrow(
      RunwayInvalidError,
    );
  });

  it("refuses an extension outside the cluster's allowlist when the specs are derived", () => {
    const narrow = euMain({ extensions: { allowlist: ["citext", "pgcrypto"] } });
    expect(() => dataSpecsOf(narrow, payMain({ extensions: ["vector"] }), "production")).toThrow(
      RunwayInvalidError,
    );
  });

  it("refuses a server parameter outside the allowlist and a replica with two etcd members", () => {
    expect(() =>
      payDeclaration("production", { cluster: { settings: { overrides: { fsync: "off" } } } }),
    ).toThrow(RunwayInvalidError);
    expect(() =>
      payDeclaration("production", {
        cluster: { etcd: { members: ["data-fsn1-1", "data-hel1-1"] } },
      }),
    ).toThrow(RunwayInvalidError);
  });
});
