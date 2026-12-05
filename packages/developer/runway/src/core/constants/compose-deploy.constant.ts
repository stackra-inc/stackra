/**
 * Stackra file contract:
 * Purpose: `COMPOSE_DEPLOY`, the fixed names of the Compose target (loop 1 step 10, STA-3273): where Runway writes its
 *          files (`.stackra/deploy/compose/<env>/`, one folder per environment, so two environments on one host never
 *          share a Compose file, a secrets file or a project, review H2), the names of those files, the build folder it reads
 *          (`.stackra/build/<group>/`, written by gen's exporter), the one topology group of loop 1 (`app`: every
 *          service in one image), the port the image listens on, the two database roles and the three database
 *          secret names Runway itself needs.
 * Boundary: constant names only, no value of any secret (ADR 0173). The images and the engine's release pins are their
 *           own constants (`COMPOSE_IMAGES`, `ENGINE_RELEASES`); the host port, a product's own images and the
 *           environment come from the root runway.
 * Runtime: isomorphic
 * Governing contract: the 2026-12-04 loop 1 plan, step 10 and items A2 (`.stackra/` is the build folder) and A3 (roles,
 *                     the migrate task, the cron trigger); ADR 0352 (decision 3: Compose is a provider); ADR 0173.
 */

/** The Compose target's names. */
export const COMPOSE_DEPLOY = Object.freeze({
  /** Runway's folder for the target, relative to the repository root; each environment has its own child folder. */
  folder: ".stackra/deploy/compose",
  /** The folder whose `.gitignore` keeps everything Runway deploys out of git. */
  ignoredFolder: ".stackra/deploy",
  /** The Compose file Runway renders. */
  composeFile: "compose.yaml",
  /** The SQL that makes the database roles, run by the one-off `roles` service. */
  rolesFile: "roles.sql",
  /** The secrets file the operator's values are written to (mode 0600), read by `docker compose --env-file`. */
  secretsFile: "secrets.env",
  /** The runtime config the image is built with: the engine's view of the databases, the queue and the secrets. */
  runtimeConfigFile: "runtime.config.json",
  /** The record of the last image built: its reference and its image id. */
  imageFile: "image.json",
  /** The image `render --image` pinned, which `up` and `smoke` keep until the next `build` or pin. */
  pinFile: "pin.json",
  /** What the last good `up` ran (its Postgres image), checked by the next `up` (a Postgres major change is refused). */
  stateFile: "state.json",
  /** One line per good `up`: when, which image, which Postgres image; the image to roll back to. */
  deploysFile: "deploys.jsonl",
  /** The folder the two Dockerfiles are written to. */
  dockerfilesFolder: "build",
  /** The build folders' parent (gen's exporter writes `<this>/<group>/`). */
  buildFolder: ".stackra/build",
  /** The facts file inside a build folder. */
  buildFactsFile: "stackra-build.json",
  /** The one topology group of loop 1: every service in one image. */
  group: "app",
  /** The environment a Compose command targets when none is named. */
  environment: "production",
  /** The port the image's one HTTP listener answers on, inside the container. */
  containerPort: 8080,
  /** The host port the listener is published on (127.0.0.1 only) when `infra.gateway.port` names none. */
  hostPort: 8080,
  /**
   * The default host port of each usual environment, so two environments on one host never start on one port; any
   * other environment gets `hostPort` + 300, unless `infra.gateway.port` names one.
   */
  hostPorts: Object.freeze({ production: 8080, staging: 8180, preview: 8280 }) as Readonly<
    Record<string, number>
  >,
  /** How many app containers run when `infra.app.replicas` names none. */
  replicas: 1,
  /** The engine's gateway each member's process serves its own routes through. */
  gateway: "api-gateway",
  /** The engine's own health route, which a member that serves no probe routes is checked on. */
  engineHealthPath: "/__encore/healthz",
  /** The database role the services connect as: rows only, no schema change. */
  appRole: "stackra_app",
  /** The database role the migrations run as: owns each database's tables. */
  migratorRole: "stackra_migrator",
  /**
   * The packages' system-access role (`SYSTEM_ACCESS_ROLE` of @stackra/database): `NOLOGIN`, `NOBYPASSRLS`, the owner
   * of the system functions that claim due rows across tenants. The roles SQL makes it, since the migration role can
   * make no role.
   */
  systemAccessRole: "stackra_system_access",
  /**
   * The oldest Postgres major the Compose target runs on: from 16, a role can be granted `SET` without `ADMIN` or
   * inheritance, which the system-access grant relies on (R3b-L1). `up` refuses an older image tag, and the roles SQL
   * refuses an older server (`server_version_num` below `postgresMinimumVersionNum`).
   */
  postgresMinimumMajor: 16,
  /** `postgresMinimumMajor` as `server_version_num` writes it. */
  postgresMinimumVersionNum: 160_000,
  /** The secret names Runway needs for the database, beside the ones the members declare. */
  databaseSecrets: Object.freeze({
    /** The Postgres superuser's password: only the `postgres` and `roles` services see it. */
    admin: "STACKRA_DB_ADMIN_PASSWORD",
    /** The app role's password: the services see it, through the runtime config. */
    app: "STACKRA_DB_APP_PASSWORD",
    /**
     * The migration role's password: only the `roles` and `migrate` services see it. `up` makes a new one for each run
     * and hands it to Compose in its environment, never in the secrets file (round 7).
     */
    migrator: "STACKRA_DB_MIGRATOR_PASSWORD",
  }),
});
