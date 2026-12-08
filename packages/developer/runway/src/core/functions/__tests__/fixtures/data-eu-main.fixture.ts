/**
 * Stackra file contract:
 * Purpose: the Figentra Data fixtures the unit tests share (ADR 0544): the EU cluster file as the design describes it
 *          (primary in fsn1, replica in hel1, admin node and third etcd member in nbg1, Hyperdrive through the tunnel,
 *          backups to R2) and a Pay-like database block with Hyperdrive on, plus helpers that parse them and build a
 *          declaration for one environment.
 * Boundary: test only; every credential is a NAME of a job variable, never a value; the addresses are private
 *           examples.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0544 (decisions 1, 3, 5, 6; proposed, STA-3616).
 */
import { parseDataCluster } from "#core/functions/parse-data-cluster.function";
import { parseDataDatabase } from "#core/functions/parse-data-database.function";
import type { DataCluster } from "#core/types/data-cluster.type";
import type { DataDatabase } from "#core/types/data-database.type";
import type { DataDeclaration } from "#core/types/data-declaration.type";

/** The EU cluster file, as written (defaults left out). */
export const EU_MAIN_DOCUMENT = Object.freeze({
  key: "eu-main",
  region: "eu",
  jurisdiction: "eu",
  nodes: [
    {
      name: "data-fsn1-1",
      role: "primary",
      location: "fsn1",
      class: "ccx33",
      privateIp: "10.20.0.11",
      dataVolumeGb: 200,
    },
    {
      name: "data-hel1-1",
      role: "replica",
      location: "hel1",
      class: "ccx33",
      privateIp: "10.20.0.12",
      dataVolumeGb: 200,
    },
  ],
  admin: {
    node: { name: "data-nbg1-admin", location: "nbg1", class: "cx22", privateIp: "10.20.0.10" },
    vault: { project: "figentra-data", environment: "prod", path: "/clusters/eu-main" },
    secrets: {
      adminUrl: "DATA_EU_MAIN_ADMIN_URL",
      patroniPassword: "DATA_EU_MAIN_PATRONI_PASSWORD",
    },
  },
  etcd: { members: ["data-fsn1-1", "data-hel1-1", "data-nbg1-admin"] },
  settings: { overrides: { max_connections: 400, work_mem: "16MB" } },
  hyperdrive: {
    originHost: "db-eu-main.tunnel.example.com",
    accessClientId: "DATA_EU_MAIN_ACCESS_CLIENT_ID",
    accessClientSecret: "DATA_EU_MAIN_ACCESS_CLIENT_SECRET",
  },
  backup: { bucket: "figentra-data-eu-main", endpoint: "https://example.r2.cloudflarestorage.com" },
});

/** A Pay-like database block with Hyperdrive for its Workers target. */
export const PAY_MAIN_BLOCK = Object.freeze({
  database: "pay",
  cluster: { staging: "eu-main", production: "eu-main" },
  region: "eu",
  schemas: ["app"],
  extensions: ["citext", "pgcrypto"],
  hyperdrive: { enabled: true },
  vault: { project: "pay-prod", path: "/runtime/data/main-db" },
});

/** The parsed cluster, every default filled; `override` is merged into the document first. */
export function euMain(override: Record<string, unknown> = {}): DataCluster {
  return parseDataCluster({ ...structuredClone(EU_MAIN_DOCUMENT), ...override }, "eu-main fixture");
}

/** The parsed database under resource `main-db`; `override` is merged into the block first. */
export function payMain(override: Record<string, unknown> = {}): DataDatabase {
  return parseDataDatabase(
    "main-db",
    { ...structuredClone(PAY_MAIN_BLOCK), ...override },
    "pay fixture",
  );
}

/** A declaration of `payMain` on `euMain` for `environment`. */
export function payDeclaration(
  environment = "production",
  overrides: {
    readonly cluster?: Record<string, unknown>;
    readonly database?: Record<string, unknown>;
  } = {},
): DataDeclaration {
  return {
    cluster: euMain(overrides.cluster),
    databases: [payMain(overrides.database)],
    environment,
  };
}
