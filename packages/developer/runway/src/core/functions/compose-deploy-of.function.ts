/**
 * Stackra file contract:
 * Purpose: `composeDeployOf(input)`, the Compose target's plan (loop 1 step 10, STA-3273; plan item A3): the Compose
 *          file that runs one group's image on one Docker host, the roles SQL, and the secret names the secrets file
 *          must hold. The services, in start order:
 *          1. `postgres` (when the group has a database): the pinned Postgres image, its data on a named volume, never
 *             published; the superuser password is the only secret it sees.
 *          2. `roles`, a one-off of the same image: runs the roles SQL (`databaseRolesSqlOf`) as the superuser once
 *             Postgres is healthy, making the app role and the migration role; the role passwords reach psql only
 *             through its environment, never its arguments (review M2).
 *          3. `nsqd` (when the group has a topic): the pinned queue, its data on a named volume, never published.
 *          4. `migrate`, a one-off of the app's own image: runs the build's migrate command as the migration role
 *             once the roles exist, so the migrations finish before the app takes traffic (questionnaire X8).
 *          5. with one image per member (`serviceImages`, by member key) one `app-<member>` service each, so each member
 *             runs in its own process with its own database connection, scheduler and queue worker (STA-3273); an app
 *             of one member may run one image as `app`. Each: the member's image (`infra.app.replicas` containers,
 *             one host port each; member N's ports follow member N-1's), its queue names and scheduler tick lock
 *             prefixed with its member key (`STACKRA_QUEUE_NAMESPACE`, `STACKRA_SCHEDULER_NAMESPACE`) and the process
 *             booting only that member (`STACKRA_HOSTED_SERVICES`, the member key, never an adopted engine name, with
 *             `STACKRA_HOSTING=compose`, so a list the image cannot honour refuses to start), started after the
 *             migrations finished and the queue is healthy, published on 127.0.0.1 only, as a non-root user with a
 *             read-only root file system, every capability dropped and no new privileges, healthy once `/readyz`
 *             answers; with crons it starts the in-process scheduler (`STACKRA_SCHEDULER=in-process`, A3), whose tick
 *             lock lets one replica through per minute; with a database it starts the in-process queue worker
 *             (`STACKRA_QUEUE_WORKER=in-process`, round 4), so the jobs stored in the Postgres queue run with no
 *             worker deployment, each once (the store hands a job to one replica).
 *          Each service's `environment` lists only the secrets it needs, as `${NAME}` that `docker compose
 *          --env-file <secrets file>` fills, so the Compose file holds no value.
 * Boundary: pure. It refuses, returning no file: an image not pinned by digest (`compose_image_unpinned`; the app's
 *           own image may be a local image id, `sha256:<64 hex>`, since a local build has no registry digest yet), a
 *           secret the code reads that no member runway declares (`compose_secret_undeclared`), a host port out of
 *           range (`compose_port_invalid`), a project or environment that is not a lower-case name
 *           (`compose_name_invalid`), a database with no migrate command (`compose_migrate_missing`), crons whose
 *           code never starts the in-process scheduler (`compose_scheduler_missing`, review H1), a member secret named
 *           like Runway's or the runtime's own variables (`compose_secret_reserved`), and a replica count below one
 *           (`compose_replicas_invalid`), one image for several members (`compose_image_single`, R4-H2), several members
 *           whose server entries an older gen wrote with no member list (`compose_bundle_missing`, round 7), a member with
 *           no image in a per-member map (`compose_image_missing`), and an image for a name that is no member
 *           (`compose_image_unknown`). Codes and messages name no engine vendor (plan A48).
 * Runtime: isomorphic
 * Governing contract: the 2026-12-04 loop 1 plan, step 10 and items A2, A3 and A48; ADR 0352 (decision 3: Compose is a
 *                     provider); ADR 0173 (names only); ADR 0170 (images pinned by digest).
 */
import { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";
import { composeMembersOf } from "#core/functions/compose-members-of.function";
import { composeSecretNamesOf } from "#core/functions/compose-secret-names-of.function";
import { databaseRolesSqlOf } from "#core/functions/database-roles-sql-of.function";
import type { ComposeDeployDocument } from "#core/types/compose-deploy-document.type";
import type { ComposeDeployInput } from "#core/types/compose-deploy-input.type";
import type { ComposeDeployPlan } from "#core/types/compose-deploy-plan.type";
import type { ComposeDeployService } from "#core/types/compose-deploy-service.type";
import type { ComposeIssue } from "#core/types/compose-issue.type";

/** An image pinned by its registry digest. */
const PINNED = /^[^\s@]+@sha256:[\da-f]{64}$/;

/** A local image id (a built image with no registry digest yet). */
const LOCAL_ID = /^sha256:[\da-f]{64}$/;

/** A lower-case name. */
const NAME = /^[a-z][\da-z-]*$/;

/** The highest TCP port. */
const MAX_PORT = 65_535;

/** Names a member secret may not take: Runway's own database names and variables the runtime or Runway set. */
const RESERVED_SECRET =
  /^(?:STACKRA_DB_[A-Z_]+|STACKRA_SCHEDULER|STACKRA_SCHEDULER_NAMESPACE|STACKRA_QUEUE_WORKER|STACKRA_QUEUE_NAMESPACE|STACKRA_HOSTED_SERVICES|STACKRA_HOSTING|NODE_[A-Z_]+|ENCORE_[A-Z_]+|PG[A-Z_]+|PATH|HOME)$/;

/** The most processes one container may start. */
const PIDS_LIMIT = 512;

/** The hardening every long-running and one-off service of the app image gets. */
const HARDENED = {
  read_only: true,
  tmpfs: ["/tmp"],
  cap_drop: ["ALL"],
  security_opt: ["no-new-privileges:true"],
  pids_limit: PIDS_LIMIT,
} as const;

/** The hardening Postgres and its one-off keep: their entrypoint switches user, so capabilities stay. */
const NO_NEW_PRIVILEGES = {
  security_opt: ["no-new-privileges:true"],
  pids_limit: PIDS_LIMIT,
} as const;

/** `${NAME}`: a value the secrets file fills when Compose reads the file. */
function fromSecrets(name: string): string {
  return `\${${name}}`;
}

/** Text order, for stable output (ES2022 has no `toSorted`). */
function sortedText(values: Iterable<string>): string[] {
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts a copy made here, which nothing else holds
  return [...values].sort((a, b) => (a === b ? 0 : a < b ? -1 : 1));
}

/**
 * The Compose plan of one group.
 *
 * @param input - the product, environment, images, host port, build facts and the members' declared secret names.
 * @example
 * composeDeployOf({ project: "acme", environment: "production", image: "sha256:…", postgresImage: "postgres:…@sha256:…",
 *   nsqImage: "nsqio/nsq:…@sha256:…", hostPort: 8080, facts, memberSecrets: ["STACKRA_AUTH_SIGNING_KEY"] });
 * // { document: { name: "acme-production", services: { postgres, roles, nsqd, migrate, app }, … }, rolesSql, … }
 */
export function composeDeployOf(input: ComposeDeployInput): ComposeDeployPlan {
  const { facts } = input;
  const issues: ComposeIssue[] = [];
  const refuse = (code: string, message: string): void => {
    issues.push({ code, message });
  };

  if (!NAME.test(input.project) || !NAME.test(input.environment))
    refuse(
      "compose_name_invalid",
      `project "${input.project}" and environment "${input.environment}" must be lower-case names (a-z, 0-9, '-')`,
    );
  if (!PINNED.test(input.image) && !LOCAL_ID.test(input.image))
    refuse(
      "compose_image_unpinned",
      `the app image ${input.image} is not pinned: use <repository>@sha256:<digest>, or build it with \`stackra runway compose build\``,
    );
  for (const [what, image] of [
    ["postgres", input.postgresImage],
    ["nsq", input.nsqImage],
  ] as const)
    if (!PINNED.test(image))
      refuse(
        "compose_image_unpinned",
        `infra.${what}.image ${image} is not pinned: add @sha256:<digest> so every host runs the same image`,
      );
  const replicas = input.replicas ?? COMPOSE_DEPLOY.replicas;
  // One process per member, by member key (an adopted engine name is only what the build selects, R4-H1). Without an
  // image per member, one image may run only an app of one member: several members in one process would share its
  // process-wide database connection (R4-H2).
  const members = composeMembersOf(facts);
  const perMember = input.serviceImages !== undefined;
  if (!perMember && members.length > 1)
    refuse(
      "compose_image_single",
      `one image cannot run the members ${members.map(({ member }) => member).join(", ")}: each runs in its own process, so give one image per member (--image ${members.map(({ member }) => `${member}=<image>`).join(",")}), or run \`stackra runway compose build\``,
    );
  // Several members need each process to check its hosted list against the image's members: an entry an older gen
  // wrote passes none, so a typo there would boot nothing (round 7).
  if (members.length > 1 && facts.bundled !== true)
    refuse(
      "compose_bundle_missing",
      "the members' server entries pass no member list to createApp (an older gen wrote them), so a wrong hosted list would boot nothing: generate the services again, then export the build folder",
    );
  for (const { member } of perMember ? members : [])
    if (input.serviceImages?.[member] === undefined)
      refuse(
        "compose_image_missing",
        `no image is given for the member ${member}: give one per member, or run \`stackra runway compose build\` again`,
      );
    else if (
      !PINNED.test(input.serviceImages[member]) &&
      !LOCAL_ID.test(input.serviceImages[member])
    )
      refuse("compose_image_unpinned", `the image of ${member} is not pinned: build it again`);
  for (const member of Object.keys(input.serviceImages ?? {}))
    if (!members.some((known) => known.member === member))
      refuse(
        "compose_image_unknown",
        `an image is given for ${member}, which is no member of this build (${members.map((known) => known.member).join(", ")})`,
      );
  if (
    !Number.isInteger(input.hostPort) ||
    input.hostPort < 1 ||
    input.hostPort + Math.max(replicas, 1) * Math.max(members.length, 1) - 1 > MAX_PORT
  )
    refuse("compose_port_invalid", `infra.gateway.port: expected a port from 1 to ${MAX_PORT}`);
  const declared = new Set(input.memberSecrets);
  for (const name of facts.secrets)
    if (!declared.has(name))
      refuse(
        "compose_secret_undeclared",
        `the code reads the secret ${name}, which no member runway declares: add it to that member's \`secrets\``,
      );
  for (const name of input.memberSecrets)
    if (RESERVED_SECRET.test(name))
      refuse(
        "compose_secret_reserved",
        `the secret name ${name} is Runway's or the runtime's own; rename it in the member's \`secrets\``,
      );
  if (facts.crons.length > 0 && facts.scheduler !== "in-process")
    refuse(
      "compose_scheduler_missing",
      `the group has crons (${facts.crons.map((cron) => cron.name).join(", ")}) but its code never starts the in-process scheduler, so none would fire on a self-hosted target: generate the services again (gen's cron.ts starts it)`,
    );
  if (!Number.isInteger(replicas) || replicas < 1)
    refuse("compose_replicas_invalid", "infra.app.replicas: expected a whole number of 1 or more");
  const hasDatabase = facts.databases.length > 0;
  if (hasDatabase && facts.migrate === undefined)
    refuse(
      "compose_migrate_missing",
      "the group has a database but its build facts name no migrate command: export the build folder again",
    );

  const secrets = COMPOSE_DEPLOY.databaseSecrets;
  const secretNames = composeSecretNamesOf(facts, input.memberSecrets);
  if (issues.length > 0) return { secretNames, issues };

  const services: Record<string, ComposeDeployService> = {};
  const volumes: Record<string, Record<string, never>> = {};
  const appDepends: Record<string, NonNullable<ComposeDeployService["depends_on"]>[string]> = {};

  if (hasDatabase) {
    volumes["postgres-data"] = {};
    services["postgres"] = {
      image: input.postgresImage,
      environment: { POSTGRES_USER: "postgres", POSTGRES_PASSWORD: fromSecrets(secrets.admin) },
      volumes: ["postgres-data:/var/lib/postgresql/data"],
      ...NO_NEW_PRIVILEGES,
      healthcheck: {
        test: ["CMD", "pg_isready", "-U", "postgres", "-d", "postgres"],
        interval: "5s",
        timeout: "3s",
        retries: 20,
        start_period: "5s",
      },
      restart: "unless-stopped",
    };
    services["roles"] = {
      image: input.postgresImage,
      // The role passwords reach psql only through its environment (`getenv` in the roles SQL), never its arguments.
      command: ["psql", "-v", "ON_ERROR_STOP=1", "-f", `/stackra/${COMPOSE_DEPLOY.rolesFile}`],
      environment: {
        PGHOST: "postgres",
        PGUSER: "postgres",
        PGDATABASE: "postgres",
        PGPASSWORD: fromSecrets(secrets.admin),
        [secrets.app]: fromSecrets(secrets.app),
        [secrets.migrator]: fromSecrets(secrets.migrator),
      },
      volumes: [`./${COMPOSE_DEPLOY.rolesFile}:/stackra/${COMPOSE_DEPLOY.rolesFile}:ro`],
      depends_on: { postgres: { condition: "service_healthy" } },
      ...NO_NEW_PRIVILEGES,
    };
    services["migrate"] = {
      image: input.image,
      pull_policy: LOCAL_ID.test(input.image) ? "never" : "missing",
      entrypoint: [...(facts.migrate ?? [])],
      environment: {
        PGHOST: "postgres",
        PGPORT: "5432",
        PGUSER: COMPOSE_DEPLOY.migratorRole,
        PGPASSWORD: fromSecrets(secrets.migrator),
        STACKRA_DB_APP_ROLE: COMPOSE_DEPLOY.appRole,
      },
      depends_on: { roles: { condition: "service_completed_successfully" } },
      ...HARDENED,
    };
    appDepends["migrate"] = { condition: "service_completed_successfully" };
  }

  if (facts.topics.length > 0) {
    volumes["nsq-data"] = {};
    services["nsqd"] = {
      image: input.nsqImage,
      command: ["/nsqd", "--data-path=/data", "--broadcast-address=nsqd"],
      volumes: ["nsq-data:/data"],
      cap_drop: ["ALL"],
      ...NO_NEW_PRIVILEGES,
      healthcheck: {
        test: ["CMD", "wget", "-q", "-O", "/dev/null", "http://127.0.0.1:4151/ping"],
        interval: "5s",
        timeout: "3s",
        retries: 20,
        start_period: "3s",
      },
      restart: "unless-stopped",
    };
    appDepends["nsqd"] = { condition: "service_healthy" };
  }

  /** One app service: `image` hosting `member` (none for a build with no member), its ports from `first`, checked on `health`. */
  const appService = (
    image: string,
    member: string | undefined,
    first: number,
    health: string,
  ): ComposeDeployService => {
    const environment: Record<string, string> = {};
    if (hasDatabase) environment[secrets.app] = fromSecrets(secrets.app);
    for (const name of sortedText(facts.secrets)) environment[name] = fromSecrets(name);
    const crons = facts.crons.filter((cron) => member === undefined || cron.service === member);
    if (crons.length > 0) environment["STACKRA_SCHEDULER"] = "in-process";
    // The jobs a call or a tick stores in the Postgres queue need a worker; a host has no worker deployment.
    if (hasDatabase) environment["STACKRA_QUEUE_WORKER"] = "in-process";
    // A second line of defence: members whose processes share a database never take each other's jobs, nor block
    // each other's scheduler tick.
    if (member !== undefined && hasDatabase) {
      environment["STACKRA_QUEUE_NAMESPACE"] = member;
      environment["STACKRA_SCHEDULER_NAMESPACE"] = member;
    }
    // The engine bundles every member into each image: the process boots only the member it hosts, by member key, and
    // refuses to start when the list cannot stand (a name it does not bundle; unset on a self-hosted image).
    if (member !== undefined) {
      environment["STACKRA_HOSTED_SERVICES"] = member;
      environment["STACKRA_HOSTING"] = "compose";
    }
    return {
      image,
      pull_policy: LOCAL_ID.test(image) ? "never" : "missing",
      ...(Object.keys(environment).length === 0 ? {} : { environment }),
      // One host port per replica: Compose publishes the range across them (127.0.0.1 only).
      ports: [
        replicas === 1
          ? `127.0.0.1:${first}:${COMPOSE_DEPLOY.containerPort}`
          : `127.0.0.1:${first}-${first + replicas - 1}:${COMPOSE_DEPLOY.containerPort}`,
      ],
      ...(replicas === 1 ? {} : { deploy: { replicas } }),
      ...(Object.keys(appDepends).length === 0 ? {} : { depends_on: appDepends }),
      healthcheck: {
        test: [
          "CMD",
          "node",
          "-e",
          `fetch('http://127.0.0.1:${COMPOSE_DEPLOY.containerPort}${health}').then((r)=>process.exit(r.ok?0:1),()=>process.exit(1))`,
        ],
        interval: "10s",
        timeout: "3s",
        retries: 6,
        start_period: "10s",
      },
      restart: "unless-stopped",
      ...HARDENED,
    };
  };
  // The probe routes' owner is ready on /readyz; any other member on the engine's own health route. A process whose
  // hosted list cannot stand never starts, so neither answers and the smoke and `up --wait` fail (round 6).
  const healthOf = (member: string | undefined): string =>
    member === undefined || facts.probes === member || (!perMember && facts.probes === undefined)
      ? "/readyz"
      : COMPOSE_DEPLOY.engineHealthPath;
  if (perMember)
    for (const [index, { member }] of members.entries())
      services[`app-${member}`] = appService(
        input.serviceImages?.[member] ?? input.image,
        member,
        input.hostPort + index * replicas,
        healthOf(member),
      );
  else {
    const only = members[0]?.member;
    services["app"] = appService(input.image, only, input.hostPort, healthOf(only));
  }

  const document: ComposeDeployDocument = {
    name: `${input.project}-${input.environment}`,
    services,
    volumes,
  };
  return {
    document,
    ...(hasDatabase
      ? { rolesSql: databaseRolesSqlOf(facts.databases.map((database) => database.name)) }
      : {}),
    secretNames,
    issues,
  };
}
