/**
 * Stackra file contract:
 * Purpose: the Compose stack fixture of the G1 tests (STA-3856): a root runway's `targets.compose` with the ops host
 *          (SSH alias, its `ops_tunnel` network) and a ZITADEL stack for staging (its own Postgres 17 with a named
 *          volume and a health check, ZITADEL behind the tunnel with an HTTP/2 origin, two vault names, one shared by
 *          both services, and the first-instance token as an output), and `composeStackRoot(change)` to vary it.
 * Boundary: test data only; images carry made-up digests and no value appears anywhere (secrets are names).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3856.
 */
import type { RootRunway } from "#core/types/root-runway.type";

/** A made-up digest, 64 hex digits of `digit`. */
export const digestOf = (digit: string): string => `sha256:${digit.repeat(64)}`;

/** The ZITADEL stack's services. */
const SERVICES = {
  postgres: {
    image: `postgres:17@${digestOf("a")}`,
    environment: { POSTGRES_USER: "zitadel", POSTGRES_DB: "zitadel" },
    secrets: { POSTGRES_PASSWORD: "ZITADEL_DB_PASSWORD" },
    volumes: ["pg-data:/var/lib/postgresql/data"],
    healthcheck: { test: ["CMD-SHELL", "pg_isready -U zitadel"], intervalSeconds: 5, retries: 20 },
    memory: "512m",
  },
  zitadel: {
    image: `ghcr.io/zitadel/zitadel:v4.0.0@${digestOf("b")}`,
    command: ["start-from-init", "--masterkeyFromEnv", "--tlsMode", "external"],
    environment: {
      ZITADEL_DATABASE_POSTGRES_HOST: "postgres",
      ZITADEL_EXTERNALDOMAIN: "id.staging.figentra.com",
      ZITADEL_EXTERNALPORT: 443,
      ZITADEL_EXTERNALSECURE: true,
      ZITADEL_FIRSTINSTANCE_PATPATH: "/machinekey/pat",
      ZITADEL_FIRSTINSTANCE_ORG_MACHINE_MACHINE_USERNAME: "runway-bootstrap",
    },
    volumes: ["machinekey:/machinekey"],
    secrets: {
      ZITADEL_MASTERKEY: "ZITADEL_MASTERKEY",
      ZITADEL_DATABASE_POSTGRES_USER_PASSWORD: "ZITADEL_DB_PASSWORD",
    },
    dependsOn: ["postgres"],
    healthcheck: {
      test: ["CMD", "/app/zitadel", "ready"],
      intervalSeconds: 10,
      startPeriodSeconds: 60,
    },
    networks: ["internal", "tunnel"],
  },
};

/** The root runway's `targets.compose` of the fixture. */
export const COMPOSE_STACK_TARGETS = {
  hosts: {
    ops: { ssh: "ssh-ops.figentra.com", networks: { tunnel: "ops_tunnel" } },
  },
  stacks: {
    zitadel: {
      host: "ops",
      environments: ["staging"],
      vault: { project: "figentra-os" },
      services: SERVICES,
      outputs: {
        STACKRA_ZITADEL_BOOTSTRAP_TOKEN: { service: "zitadel", file: "/machinekey/pat" },
      },
      ingress: {
        hostname: "id.{environment}.figentra.com",
        service: "zitadel",
        port: 8080,
        protocol: "http2",
      },
    },
  },
};

/** A loosely typed copy of the fixture a test may edit. */
export type ComposeStackFixture = {
  /** The hosts, by key. */
  hosts: Record<string, Record<string, unknown>>;
  /** The ZITADEL stack. */
  zitadel: Record<string, unknown> & { services: Record<string, Record<string, unknown>> };
};

/**
 * A root runway holding the fixture, after `change` edits a deep copy of it.
 *
 * @param change - edits the copy in place (a test's variation).
 * @example
 * composeStackRoot(({ zitadel }) => { zitadel["keep"] = 2; });
 */
export function composeStackRoot(
  change: (fixture: ComposeStackFixture) => void = () => undefined,
): RootRunway {
  const copy = structuredClone(COMPOSE_STACK_TARGETS);
  const fixture: ComposeStackFixture = {
    hosts: copy.hosts as ComposeStackFixture["hosts"],
    zitadel: copy.stacks.zitadel as unknown as ComposeStackFixture["zitadel"],
  };
  change(fixture);
  const compose = { hosts: fixture.hosts, stacks: { zitadel: fixture.zitadel } };
  return {
    version: 3,
    project: "os",
    environments: { staging: {} },
    targets: { compose },
  } as unknown as RootRunway;
}
