/**
 * Stackra file contract:
 * Purpose: `composeUp(context, options)`, `stackra runway compose up` (loop 1 step 10, STA-3273): deploys one
 *          environment of the group on this Docker host, in the order the plan needs and stopping at the first failure:
 *          1. checks the secrets file (`checkComposeSecrets`: present, mode 0600, every name);
 *          2. refuses a Postgres image whose major version differs from the one the last good `up` ran on the same
 *             data (review M7: a new default after a Runway upgrade would otherwise crash-loop Postgres);
 *          3. renders the Compose files again (`composeRender`, with the `--image` given, else the pinned or built
 *             image, review M5), so what starts is what the runway says now;
 *          4. runs the no-network smoke of that image (`composeSmoke`) before anything else touches it;
 *          5. `docker compose up --detach --wait`: Postgres, then the roles one-off, the queue, the migrate one-off,
 *             then the app, each waiting for the one before it to be healthy or to have exited 0, so the migrations
 *             finish before the app takes traffic. `--wait` returns once every long-running service is healthy;
 *          6. records the good `up`: `state.json` (the Postgres image now on the data) and one line in
 *             `deploys.jsonl` (when, which app image, which Postgres image), the image to roll back to with
 *             `up --image <an earlier image>` (review M8).
 * Boundary: runs `docker` through the given runner, in the environment's folder. It reads no secret value: Compose
 *           reads the secrets file itself. Throws `RunwayUnresolvedError` for a missing input or a Postgres major
 *           change, `RunwayComposeFailedError` when the smoke or Compose fails (with the services' last log lines).
 *           This is not ADR 0352's provider port: `runway deploy` and `runway promote` stay untouched and do not
 *           drive Compose yet, and the record is local to the host, not a GitHub deployment.
 * Runtime: node
 * Governing contract: the 2026-12-04 loop 1 plan, step 10 and item A3; ADR 0352 (decisions 3 and 7, in part);
 *                     questionnaire X8 (migrations before traffic).
 */
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";
import { RunwayComposeFailedError } from "#core/errors/runway-compose-failed.error";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { checkComposeSecrets } from "#node/functions/check-compose-secrets.function";
import { composeImageOf } from "#node/functions/compose-image-of.function";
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
 * @param options - the runner, a line logger, how long `--wait` may take, an image to run, and the clock.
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
    readonly now?: () => Date;
  },
): Promise<string> {
  const { run, log } = options;
  const secrets = checkComposeSecrets(context);
  await checkPostgresMajor(context, run);
  composeRender(context, options.image);
  const image = composeImageOf(context, options.image);
  // A given image is smoked as given; otherwise the last build's, one per member when it made one per member.
  await composeSmoke(context, {
    run,
    log,
    ...(options.image === undefined ? {} : { image: options.image }),
  });
  const file = join(context.deployDir, COMPOSE_DEPLOY.composeFile);
  const compose = ["compose", "-f", file, "--env-file", secrets];
  log(`starting ${context.project}-${context.environment}: postgres, roles, nsqd, migrate, app`);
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
      { cwd: context.deployDir },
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
  const at = (options.now ?? (() => new Date()))().toISOString();
  writeFileSync(
    join(context.deployDir, COMPOSE_DEPLOY.stateFile),
    `${JSON.stringify({ postgresImage: context.postgresImage, at }, null, 2)}\n`,
  );
  appendFileSync(
    join(context.deployDir, COMPOSE_DEPLOY.deploysFile),
    `${JSON.stringify({ at, environment: context.environment, image, postgresImage: context.postgresImage, replicas: context.replicas })}\n`,
  );
  log(`up: ${context.baseUrl} (recorded in ${COMPOSE_DEPLOY.deploysFile})`);
  return status;
}
