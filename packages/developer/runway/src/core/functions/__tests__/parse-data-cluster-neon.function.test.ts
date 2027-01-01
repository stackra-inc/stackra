/**
 * Stackra file contract:
 * Purpose: unit tests for the managed Neon cluster driver in `DATA_CLUSTER_SCHEMA`, `parseDataCluster`, `dataSpecsOf`,
 *          `planData`, self-hosted-only guards, and `previewDatabaseOf` cluster unification.
 * Boundary: test only; pure core logic, no network or filesystem.
 * Runtime: node (vitest)
 * Governing contract: ADR 0544 (decisions 5 to 10; proposed, STA-3616); ADR 0542 (decision 3); ADR 0238; ADR 0022.
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { dataClusterTfvars } from "#core/functions/data-cluster-tfvars.function";
import { dataRestorePlan } from "#core/functions/data-restore-plan.function";
import { dataSpecsOf } from "#core/functions/data-specs-of.function";
import { derivedParameters } from "#core/functions/derived-parameters.function";
import { parseDataCluster } from "#core/functions/parse-data-cluster.function";
import { parseDataDatabase } from "#core/functions/parse-data-database.function";
import type { RootRunway } from "#core/types/root-runway.type";
import { planData } from "#core/functions/plan-data.function";
import { previewDatabaseOf } from "#core/functions/preview-database-of.function";
import { renderDataCluster } from "#core/functions/render-data-cluster.function";
import { euMain } from "#core/functions/__tests__/fixtures/data-eu-main.fixture";
import type { NeonDataCluster } from "#core/types/neon-data-cluster.type";

const NEON_DOC = Object.freeze({
  key: "eu-neon",
  driver: "neon",
  project: "organza",
  region: "eu",
  jurisdiction: "eu",
});

function neonCluster(override: Record<string, unknown> = {}): NeonDataCluster {
  return parseDataCluster({ ...structuredClone(NEON_DOC), ...override }, "eu-neon fixture") as NeonDataCluster;
}

const NEON_DB_BLOCK = Object.freeze({
  database: "pos",
  cluster: { staging: "eu-neon", production: "eu-neon" },
  region: "eu",
  schemas: ["app"],
  extensions: ["pgcrypto"],
  hyperdrive: { enabled: true },
  vault: { project: "organza-prod", path: "/runtime/data/pos-db" },
});

describe("Neon DATA_CLUSTER_SCHEMA and core data functions", () => {
  it("parses a minimal Neon cluster and fills defaults", () => {
    const cluster = neonCluster();
    expect(cluster.driver).toBe("neon");
    expect(cluster.project).toBe("organza");
    expect(cluster.region).toBe("eu");
    expect(cluster.jurisdiction).toBe("eu");
    expect(cluster.branch).toBe("main");
    expect(cluster.pgVersion).toBe(17);
    expect(cluster.suspendTimeout).toBe(300);
    expect(cluster.apiKey).toBe("NEON_API_KEY");
    expect(cluster.deletionProtection).toBe(true);
    expect(cluster.extensions.allowlist).toContain("pgcrypto");
  });

  it("accepts explicit neonRegion, computeUnits, orgId, and string pgVersion", () => {
    const cluster = neonCluster({
      neonRegion: "aws-eu-central-1",
      pgVersion: "16",
      branch: "prod",
      computeUnits: { min: 0.5, max: 4 },
      suspendTimeout: 0,
      apiKey: "ORGANZA_NEON_API_KEY",
      orgId: "org-1234",
    });
    expect(cluster.neonRegion).toBe("aws-eu-central-1");
    expect(cluster.pgVersion).toBe(16);
    expect(cluster.branch).toBe("prod");
    expect(cluster.computeUnits).toEqual({ min: 0.5, max: 4 });
    expect(cluster.suspendTimeout).toBe(0);
    expect(cluster.apiKey).toBe("ORGANZA_NEON_API_KEY");
    expect(cluster.orgId).toBe("org-1234");
  });

  it("refuses self-hosted-only fields on driver: neon", () => {
    expect(() =>
      neonCluster({
        nodes: [{ name: "n1", role: "primary", location: "fsn1", class: "cx22", privateIp: "10.0.0.1" }],
      }),
    ).toThrow(RunwayInvalidError);
    expect(() => neonCluster({ etcd: { members: ["n1"] } })).toThrow(RunwayInvalidError);
    expect(() => neonCluster({ pigstyVersion: "v4.6.0" })).toThrow(RunwayInvalidError);
    expect(() => neonCluster({ endpoints: { primary: 5433 } })).toThrow(RunwayInvalidError);
    expect(() => neonCluster({ pooler: { defaultPoolSize: 20 } })).toThrow(RunwayInvalidError);
  });

  it("refuses jurisdiction mismatch, missing neonRegion for non-EU preset, secret values as apiKey, and inverted computeUnits", () => {
    expect(() => neonCluster({ jurisdiction: "ae" })).toThrow(RunwayInvalidError);
    expect(() => neonCluster({ region: "me", jurisdiction: "ae" })).toThrow(RunwayInvalidError);
    expect(() => neonCluster({ apiKey: "napi_live_secret_value" })).toThrow(RunwayInvalidError);
    expect(() => neonCluster({ computeUnits: { min: 4, max: 1 } })).toThrow(RunwayInvalidError);
    expect(() => neonCluster({ extensions: { allowlist: ["not_an_extension"] } })).toThrow(
      RunwayInvalidError,
    );
  });

  it("refuses self-hosted rendering and restore-plan functions on a Neon cluster", () => {
    const cluster = neonCluster();
    const db = parseDataDatabase("pos-db", NEON_DB_BLOCK, "pos fixture");
    expect(() => dataClusterTfvars(cluster)).toThrow(RunwayInvalidError);
    expect(() => renderDataCluster(cluster, [db])).toThrow(RunwayInvalidError);
    expect(() => derivedParameters(cluster)).toThrow(RunwayInvalidError);
    expect(() =>
      dataRestorePlan(cluster, {
        database: "pos_production",
        target: "2026-12-08T10:15:00Z",
        scratchNode: "data-hel1-1",
      }),
    ).toThrow(RunwayInvalidError);
  });

  it("derives Neon DataSpecs with direct Hyperdrive on port 5432 and no Access credentials", () => {
    const cluster = neonCluster();
    const db = parseDataDatabase("pos-db", NEON_DB_BLOCK, "pos fixture");
    const specs = dataSpecsOf(cluster, db, "production", "prod");
    expect(specs.hyperdrive).toEqual({
      name: "pos-production",
      originHost: "",
      port: 5432,
      database: "pos_production",
      user: "pos_production_hd_a",
      originConnectionLimit: 20,
      caching: false,
    });
    expect(specs.hyperdrive?.accessClientIdName).toBeUndefined();
    expect(specs.hyperdrive?.accessClientSecretName).toBeUndefined();
  });

  it("plans Neon database, roles, credentials, and Hyperdrive cleanly without SQL-only diffs", () => {
    const cluster = neonCluster();
    const db = parseDataDatabase("pos-db", NEON_DB_BLOCK, "pos fixture");
    const plan = planData(
      { cluster, databases: [db], environment: "production", vaultEnvironment: "prod" },
      { databases: {}, hyperdrive: {} },
    );
    expect(plan.refused).toBe(false);
    expect(plan.lines.some((line) => line.step === "database")).toBe(true);
    expect(plan.lines.some((line) => line.step === "role")).toBe(true);
    expect(plan.lines.some((line) => line.step === "credentials")).toBe(true);
    expect(plan.lines.some((line) => line.step === "hyperdrive")).toBe(true);
    expect(plan.lines.some((line) => line.step === "settings")).toBe(false);
    expect(plan.lines.some((line) => line.step === "schema")).toBe(false);
    expect(plan.lines.some((line) => line.step === "grant")).toBe(false);
  });

  it("unifies previewDatabaseOf with a Neon data cluster reference", () => {
    const root = {
      version: 3,
      project: "organza",
      environments: {
        preview: {
          shared: {
            database: {
              from: "branch",
              branch: { provider: "neon", cluster: "eu-neon" },
            },
          },
        },
      },
    } as unknown as RootRunway;
    const cluster = neonCluster({ branch: "staging" });
    const resolved = previewDatabaseOf(root, "feat/checkout", {
      clusters: { "eu-neon": cluster },
    });
    expect(resolved).toEqual({
      from: "branch",
      provider: "neon",
      project: "organza",
      cluster: "eu-neon",
      parent: "staging",
      name: "preview-feat-checkout",
    });

    expect(() =>
      previewDatabaseOf(root, "feat/checkout", { clusters: { "eu-neon": euMain() } }),
    ).toThrow(RunwayInvalidError);
    expect(() => previewDatabaseOf(root, "feat/checkout")).toThrow(RunwayInvalidError);
  });
});
