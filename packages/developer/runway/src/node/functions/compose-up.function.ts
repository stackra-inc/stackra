/**
 * Stackra file contract:
 * Purpose: `composeUp(context, options)`, `stackra runway compose up` (loop 1 step 10, STA-3273): deploys one
 *          environment of the group on this Docker host, in the order the plan needs and stopping at the first failure:
 *          1. checks the secrets file (`checkComposeSecrets`: present, mode 0600, every name);
 *          2. refuses a Postgres image below the supported major (16, R3b-L1), and one whose major version differs
 *             from the one the last good `up` ran on the same data (review M7: a new default after a Runway upgrade
 *             would otherwise crash-loop Postgres);
 *          3. renders the Compose files again (`composeRender`, with the `--image` given, else the pinned or built
 *             image, review M5), so what starts is what the runway says now;
 *          4. runs the no-network smoke of that image (`composeSmoke`) before anything else touches it;
 *          5. `docker compose up --detach --wait`: Postgres, then the roles one-off, the queue, the migrate one-off,
 *             then the app, each waiting for the one before it to be healthy or to have exited 0, so the migrations
 *             finish before the app takes traffic. `--wait` returns once every long-running service is healthy;
 *          6. records the good `up`: `state.json` (the Postgres image now on the data) and one line in
 *             `deploys.jsonl` (when, which app image and every member's image by member key, which Postgres image).
 *             `up --rollback previous|<at>` runs every member's image of one record together
 *             (`composeRollbackImagesOf`), and `up --image <member>=<image>,…` any images (review M8, R4-H2). A
 *             record also holds each database's applied version after the up (`schema`) and, for a rollback, the
 *             record it went back to (`rollbackOf`): `previous` then steps back through the history, and a rollback
 *             to code older than the schema is warned about (round 7).
 *          The migration role's password is made for each up and handed to Compose in its environment only; the
 *          one-off containers that held it are removed after the up, so it is never kept on the host (round 7).
 *          The compose provider runs it unchanged against a host it reaches over SSH (`targets.compose.hosts`): it
 *          passes the host's runner, which carries that password on SSH's standard input, and the host's secrets check.
 * Boundary: runs `docker` through the given runner, in the environment's folder. It reads no secret value: Compose
 *           reads the secrets file itself. Throws `RunwayUnresolvedError` for a missing input or a Postgres major
 *           change, `RunwayComposeFailedError` when the smoke or Compose fails (with the services' last log lines).
 *           ADR 0352's provider port reaches it through `ComposeProviderDriver` (apply and rollback), which passes
 *           the commit it ships as `sha`; the record then names that commit, so the provider's `current` can read
 *           it back. The record is local to the host, not a GitHub deployment.
 * Runtime: node
 * Governing contract: the 2026-12-04 loop 1 plan, step 10 and item A3; ADR 0352 (decisions 3 and 7, in part);
 *                     questionnaire X8 (migrations before traffic).
 */
import { randomBytes } from "node:crypto";
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";
import { RunwayComposeFailedError } from "#core/errors/runway-compose-failed.error";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { checkComposeSecrets } from "#node/functions/check-compose-secrets.function";
import { composeImagesOf } from "#node/functions/compose-images-of.function";
import { composeRollbackImagesOf } from "#node/functions/compose-rollback-images-of.function";
import { composeRender } from "#node/functions/compose-render.function";
import { composeSmoke } from "#node/functions/compose-smoke.function";
import type { CommandRunner } from "#node/types/command-runner.type";
import type { ComposeContext } from "#node/types/compose-context.type";

/**
 * The Postgres major version an image reference names, from its tag: `postgres:17`, `postgres:17.2-alpine`,
 * `postgres:16-bookworm@sha256:…` (`17`, `17`, `16`), or a `pg<N>` part (`pgvector/pgvector:0.8.0-pg17` → `17`);
 * undefined when the tag names none (a digest only, or `latest`).
 */
function majorOf(image: string): string | undefined {
  const tag = /:([^:@/]+)(?:@|$)/.exec(image)?.[1] ?? "";
  return /(?:^|-)pg(\d+)(?:$|[.-])/.exec(tag)?.[1] ?? /^(\d+)(?:$|[.-])/.exec(tag)?.[1];
}

/**
 * Refuses a Postgres major change on data an earlier `up` made.
 *
 * @throws RunwayUnresolvedError naming both images and what to do.
 */
async function checkPostgresMajor(context: ComposeContext, run: CommandRunner): Promise<void> {
  const now = majorOf(context.postgresImage);
  if (now === undefined)
    throw new RunwayUnresolvedError(
      `the Postgres image ${context.postgresImage} names no major version in its tag, so up cannot tell whether it reads ${context.environment}'s data: use a tag such as postgres:17-alpine@sha256:<digest>`,
    );
  if (Number(now) < COMPOSE_DEPLOY.postgresMinimumMajor)
    throw new RunwayUnresolvedError(
      `the Postgres image ${context.postgresImage} is Postgres ${now}, and the Compose target needs Postgres ${COMPOSE_DEPLOY.postgresMinimumMajor} or later (the migration role acts as the system-access role through SET membership, which older servers lack): pin environments.${context.environment}.infra.postgres.image to a newer image`,
    );
  const path = join(context.deployDir, COMPOSE_DEPLOY.stateFile);
  if (!existsSync(path)) {
    // No record of an earlier up, but the data volume may still be there (a deleted folder): refuse to guess.
    const volume = `${context.project}-${context.environment}_postgres-data`;
    const found = await run(
      "docker",
      ["volume", "ls", "-q", "--filter", `name=^${volume}$`],
      {},
    ).catch(() => "");
    if (found.trim() === volume)
      throw new RunwayUnresolvedError(
        `the volume ${volume} holds ${context.environment}'s data but ${COMPOSE_DEPLOY.stateFile} is gone, so up cannot tell which Postgres major wrote it: restore the folder, or write ${COMPOSE_DEPLOY.stateFile} with the image that wrote the data, or remove the volume to start empty`,
      );
    return;
  }
  const before = (JSON.parse(readFileSync(path, "utf8")) as { postgresImage?: unknown })
    .postgresImage;
  if (typeof before !== "string") return;
  const was = majorOf(before);
  if (was !== undefined && was !== now)
    throw new RunwayUnresolvedError(
      `${context.environment}'s data was written by Postgres ${was} (${before}) and this up would start Postgres ${now} (${context.postgresImage}), which cannot read it: pin environments.${context.environment}.infra.postgres.image to the old image, or upgrade the data first (pg_upgrade or a dump and restore), then remove ${COMPOSE_DEPLOY.stateFile}`,
    );
}

/**
 * Smokes the image, then starts the environment with Compose, and records it.
 *
 * @param context - the Compose context (`readComposeContext`).
 * @param options - the runner, a line logger, how long `--wait` may take, an image to run, a recorded up to roll back
 *                  to, the commit the up ships (recorded as `sha`), the clock, and the secrets file check (the host's
 *                  over SSH when the runner reaches a remote host, STA-3273; `checkComposeSecrets` of this host when
 *                  absent), which answers the file's path as the runner passes it to `--env-file`.
 * @returns the services Compose reports, one line each (`docker compose ps`).
 * @throws RunwayUnresolvedError when the secrets file or the image is missing, or Postgres would change major.
 * @throws RunwayComposeFailedError when the smoke fails or a service never becomes healthy.
 * @example
 * await composeUp(readComposeContext(root, "production"), { run: runProgram, log: console.log });
 */
export async function composeUp(
  context: ComposeContext,
  options: {
    readonly run: CommandRunner;
    readonly log: (line: string) => void;
    readonly waitSeconds?: number;
    readonly image?: string;
    readonly rollback?: string;
    /** The commit this up ships, when a provider runs it (`ComposeProviderDriver`); recorded in `deploys.jsonl`. */
    readonly sha?: string;
    readonly now?: () => Date;
    /** Checks the secrets file and answers its path; the remote host's check when the runner reaches one. */
    readonly checkSecrets?: (context: ComposeContext) => string | Promise<string>;
  },
): Promise<string> {
  const { run, log } = options;
  if (options.image !== undefined && options.rollback !== undefined)
    throw new RunwayUnresolvedError("give --image or --rollback, not both");
  const secrets = await (options.checkSecrets ?? checkComposeSecrets)(context);
  // A rollback runs every member's image of one recorded good up, together, as if given with --image (review M8).
  const rollback =
    options.rollback === undefined ? undefined : composeRollbackImagesOf(context, options.rollback);
  const given = rollback === undefined ? options.image : rollback.images;
  if (rollback !== undefined) {
    log(`rolling back ${context.environment} to the up at ${rollback.at}: ${rollback.images}`);
    if (rollback.warning !== undefined) log(`warning: ${rollback.warning}`);
  }
  await checkPostgresMajor(context, run);
  composeRender(context, given);
  const images = composeImagesOf(context, given);
  // Given images are smoked as given; otherwise the pinned or last built ones, one per member for several members.
  await composeSmoke(context, {
    run,
    log,
    ...(given === undefined ? {} : { image: given }),
  });
  const file = join(context.deployDir, COMPOSE_DEPLOY.composeFile);
  const compose = ["compose", "-f", file, "--env-file", secrets];
  log(`starting ${context.project}-${context.environment}: postgres, roles, nsqd, migrate, app`);
  // The migration role's password lives for this up only (round 7): made here, handed to Compose in its environment
  // (never written to the secrets file), set by the roles one-off and used by the migrate one-off, whose containers are
  // removed once the up is done, so no copy stays on the host.
  const migrator = {
    [COMPOSE_DEPLOY.databaseSecrets.migrator]: randomBytes(32).toString("base64url"),
  };
  try {
    await run(
      "docker",
      [
        ...compose,
        "up",
        "--detach",
        "--wait",
        "--wait-timeout",
        String(options.waitSeconds ?? 180),
      ],
      { cwd: context.deployDir, env: migrator },
    );
  } catch (error) {
    const logs = await run("docker", [...compose, "logs", "--no-color", "--tail", "30"], {
      cwd: context.deployDir,
    }).catch(() => "");
    throw new RunwayComposeFailedError("up", `${(error as Error).message}\n${logs}`);
  }
  const status = await run(
    "docker",
    [...compose, "ps", "--all", "--format", "{{.Service}} {{.Status}}"],
    { cwd: context.deployDir },
  );
  // The one-offs are done: their containers, which hold the migration role's password, go.
  if (context.facts.databases.length > 0)
    await run("docker", [...compose, "rm", "--force", "--stop", "roles", "migrate"], {
      cwd: context.deployDir,
    }).catch(() => "");
  // Each database's applied version after this up, so a later rollback can tell older code from a newer schema.
  const schema: Record<string, number> = {};
  for (const { name } of context.facts.databases) {
    const version = Number.parseInt(
      (
        await run(
          "docker",
          [
            ...compose,
            "exec",
            "-T",
            "postgres",
            "psql",
            "-U",
            "postgres",
            "-d",
            name,
            "-Atc",
            "SELECT coalesce(max(version), 0) FROM schema_migrations",
          ],
          { cwd: context.deployDir },
        ).catch(() => "")
      ).trim(),
      10,
    );
    if (Number.isInteger(version)) schema[name] = version;
  }
  const at = (options.now ?? (() => new Date()))().toISOString();
  writeFileSync(
    join(context.deployDir, COMPOSE_DEPLOY.stateFile),
    `${JSON.stringify({ postgresImage: context.postgresImage, at }, null, 2)}\n`,
  );
  appendFileSync(
    join(context.deployDir, COMPOSE_DEPLOY.deploysFile),
    `${JSON.stringify({
      at,
      environment: context.environment,
      // The commit a provider shipped, so `stackra promote` can read what this environment runs (STA-3273).
      ...(options.sha === undefined ? {} : { sha: options.sha }),
      image: images?.image,
      // Every member's image, by member key, so a rollback brings back all of them together (R4-H2).
      ...(images?.members === undefined ? {} : { images: images.members }),
      postgresImage: context.postgresImage,
      replicas: context.replicas,
      ...(Object.keys(schema).length === 0 ? {} : { schema }),
      // A rollback names the record it went back to, so the next `--rollback previous` steps further back.
      ...(rollback === undefined ? {} : { rollbackOf: rollback.at }),
    })}\n`,
  );
  log(`up: ${context.baseUrl} (recorded in ${COMPOSE_DEPLOY.deploysFile})`);
  return status;
}
