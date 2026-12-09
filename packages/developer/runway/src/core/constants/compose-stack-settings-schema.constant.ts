/**
 * Stackra file contract:
 * Purpose: `COMPOSE_STACK_SETTINGS_SCHEMA`, the shape of the root runway's `targets.compose.hosts` and
 *          `targets.compose.stacks` (STA-3856 gap G1): the SSH hosts a Compose stack may run on, and each stack's
 *          services (pinned images, plain environment, secret names from the vault, named volumes, health checks,
 *          networks), its vault folder, its tunnel ingress, its health wait and its outputs (a value a service writes
 *          once it runs, such as ZITADEL's first-instance token, copied into the vault by name). `runway compose deploy` and
 *          `deployCompose` read it; a third-party server that cannot run on Workers (ZITADEL and its own Postgres) is
 *          the first stack.
 * Boundary: validation only, isomorphic. `TARGETS_SCHEMA` keeps `hosts` and `stacks` open, as it does for Workers
 *           members, so this schema is the one that checks them; it fills the defaults (`dir`, `sudo`, `networks`,
 *           `health`, `keep`). A secret is a NAME only (upper-case, the vault's own name): the value never appears in a
 *           runway. An image must be pinned by digest, as the services Compose target requires, so a re-apply can
 *           never pull a different image under the same tag. Volumes are named volumes only: no bind mount reaches the
 *           host's file system.
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (decision 1: one provider per destination); ADR 0173 (secrets are names); owner ruling
 *                     of 2026-12-04 (self-host first) and of 2026-12-09 (one Runway run, no owner run book); STA-3856.
 */
import { z } from "zod";

import { COMPOSE_STACK_DEFAULTS } from "#core/constants/compose-stack-defaults.constant";

/** A lower-case key: a host, a stack, a service, a network or a volume. */
const KEY = z.string().regex(/^[a-z][a-z0-9-]*$/, "Expected a lower-case name (a-z, 0-9, -)");

/** A container variable name (`POSTGRES_PASSWORD`, `ZITADEL_DATABASE_POSTGRES_HOST`). */
const VARIABLE = z
  .string()
  .regex(/^[A-Za-z_][A-Za-z0-9_]*$/, "Expected an environment variable name");

/** A vault secret name: upper-case, so it is also a safe shell variable on the host. */
const SECRET_NAME = z
  .string()
  .regex(/^[A-Z][A-Z0-9_]*$/, "Expected an upper-case vault secret name (A-Z, 0-9, _)");

/** An image pinned by digest, with or without a tag (`postgres:17@sha256:<64 hex>`). */
const PINNED_IMAGE = z
  .string()
  .regex(
    /^[^\s@]+@sha256:[\da-f]{64}$/,
    "Expected an image pinned by digest (<repository>[:tag]@sha256:<64 hex>)",
  );

/** A named volume mounted at an absolute path (`pg-data:/var/lib/postgresql/data`, `:ro` allowed). */
const VOLUME = z
  .string()
  .regex(
    /^[a-z][a-z0-9-]*:\/[^\s:]*(:ro)?$/,
    "Expected <named volume>:<absolute path>[:ro]; host bind mounts are not allowed",
  );

/** A Compose health check, in seconds where Compose takes a duration. */
const HEALTHCHECK = z.strictObject({
  test: z.array(z.string().min(1)).min(1),
  intervalSeconds: z.int().min(1).max(600).optional(),
  timeoutSeconds: z.int().min(1).max(600).optional(),
  retries: z.int().min(1).max(100).optional(),
  startPeriodSeconds: z.int().min(0).max(3600).optional(),
});

/** One service of a stack. */
const SERVICE = z.strictObject({
  image: PINNED_IMAGE,
  command: z.array(z.string()).optional(),
  // Plain configuration: no secret ever goes here (`secrets` maps a variable to a vault name instead).
  environment: z.record(VARIABLE, z.union([z.string(), z.number(), z.boolean()])).default({}),
  // Container variable -> vault secret name; the value is read from the vault at apply time only.
  secrets: z.record(VARIABLE, SECRET_NAME).default({}),
  volumes: z.array(VOLUME).default([]),
  // Started only once these are healthy (or started, when they have no health check).
  dependsOn: z.array(KEY).default([]),
  healthcheck: HEALTHCHECK.optional(),
  // `internal` (the stack's own network, no route out) or a network key the host declares (`tunnel`).
  networks: z.array(KEY).min(1).default([COMPOSE_STACK_DEFAULTS.internalNetwork]),
  memory: z
    .string()
    .regex(/^\d+[kmg]$/, "Expected a memory limit such as 512m or 1g")
    .optional(),
  user: z.string().min(1).optional(),
  readOnly: z.boolean().optional(),
});

/** One SSH host a stack runs on. */
const HOST = z.strictObject({
  // The alias the deploying machine's SSH config resolves (`ssh-ops.figentra.com`); never a key or a password.
  ssh: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._@-]*$/, "Expected an SSH host alias"),
  dir: z
    .string()
    .regex(/^\/[A-Za-z0-9._/-]+$/, "Expected an absolute folder")
    .default(COMPOSE_STACK_DEFAULTS.dir),
  sudo: z.boolean().default(true),
  // The host's own external Docker networks a stack may join, by key (`tunnel: ops_tunnel`).
  networks: z.record(KEY, z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.-]*$/)).default({}),
});

/** One stack: what runs, where, with which secrets, and how it is reached. */
const STACK = z.strictObject({
  host: KEY,
  environments: z.array(KEY).min(1),
  vault: z.strictObject({
    // The vault project's slug or name (`figentra-os`); the environment is the runway environment.
    project: KEY,
    // The folder the stack's names live in; `/runtime/<stack>` when absent.
    path: z
      .string()
      .regex(/^\/[A-Za-z0-9/_-]*$/, "Expected an absolute vault folder")
      .optional(),
  }),
  services: z.record(KEY, SERVICE),
  ingress: z
    .strictObject({
      // `{environment}` is replaced by the environment (`id.{environment}.figentra.com`).
      hostname: z
        .string()
        .regex(/^[a-z0-9{}.-]+$/, "Expected a host name, `{environment}` allowed"),
      service: KEY,
      port: z.int().min(1).max(65_535),
      // `http2` asks the tunnel for an HTTP/2 origin (ZITADEL serves gRPC and HTTP on one port).
      protocol: z.enum(["http", "http2"]).default("http"),
      network: KEY.default(COMPOSE_STACK_DEFAULTS.ingressNetwork),
    })
    .optional(),
  health: z
    .strictObject({
      timeoutSeconds: z
        .int()
        .min(10)
        .max(3600)
        .default(COMPOSE_STACK_DEFAULTS.healthTimeoutSeconds),
    })
    .default({ timeoutSeconds: COMPOSE_STACK_DEFAULTS.healthTimeoutSeconds }),
  // How many good revisions stay on the host for a rollback.
  keep: z.int().min(1).max(50).default(COMPOSE_STACK_DEFAULTS.keep),
  // Values a service writes once it runs (ZITADEL's first-instance token), copied into the vault by NAME, never
  // printed: vault name -> the service and the file inside its container.
  outputs: z
    .record(
      SECRET_NAME,
      z.strictObject({
        service: KEY,
        file: z
          .string()
          .regex(/^\/[A-Za-z0-9._/-]+$/, "Expected an absolute file path in the container"),
      }),
    )
    .default({}),
});

/** `targets.compose.hosts` and `targets.compose.stacks`, with Runway's defaults filled. */
export const COMPOSE_STACK_SETTINGS_SCHEMA = z.object({
  hosts: z.record(KEY, HOST).default({}),
  stacks: z.record(KEY, STACK).default({}),
});
