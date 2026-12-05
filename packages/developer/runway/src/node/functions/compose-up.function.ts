/**
 * Stackra file contract:
 * Purpose: `composeUp(context, options)`, `stackra runway compose up` (loop 1 step 10, STA-3273): deploys the group
 *          on this Docker host, in the order the plan needs and stopping at the first failure:
 *          1. checks the secrets file (`checkComposeSecrets`: present, mode 0600, every name);
 *          2. renders the Compose files again (`composeRender`), so what starts is what the runway says now;
 *          3. runs the no-network smoke of the image (`composeSmoke`) before anything else touches it;
 *          4. `docker compose up --detach --wait`: Postgres, then the roles one-off, the queue, the migrate one-off,
 *             then the app, each waiting for the one before it to be healthy or to have exited 0, so the migrations
 *             finish before the app takes traffic. `--wait` returns once every long-running service is healthy.
 * Boundary: runs `docker` through the given runner, in `.stackra/deploy/compose/`. It reads no secret value: Compose
 *           reads the secrets file itself. Throws `RunwayUnresolvedError` for a missing input,
 *           `RunwayComposeFailedError` when the smoke or Compose fails (with the failing service's last log lines).
 *           Nothing here is a cloud deploy: the promote and cloud deploy paths are untouched.
 * Runtime: node
 * Governing contract: the 2026-12-04 loop 1 plan, step 10 and item A3; ADR 0352 (decision 3: Compose is a provider);
 *                     questionnaire X8 (migrations before traffic).
 */
import { join } from "node:path";

import { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";
import { RunwayComposeFailedError } from "#core/errors/runway-compose-failed.error";
import { checkComposeSecrets } from "#node/functions/check-compose-secrets.function";
import { composeRender } from "#node/functions/compose-render.function";
import { composeSmoke } from "#node/functions/compose-smoke.function";
import type { CommandRunner } from "#node/types/command-runner.type";
import type { ComposeContext } from "#node/types/compose-context.type";

/**
 * Smokes the image, then starts the group with Compose.
 *
 * @param context - the Compose context (`readComposeContext`).
 * @param options - the runner, a line logger, and how long `--wait` may take.
 * @returns the services Compose reports, one line each (`docker compose ps`).
 * @throws RunwayUnresolvedError when the secrets file or the image is missing.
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
  },
): Promise<string> {
  const { run, log } = options;
  const secrets = checkComposeSecrets(context);
  composeRender(context);
  await composeSmoke(context, { run, log });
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
    {
      cwd: context.deployDir,
    },
  );
  log(`up: ${context.baseUrl}`);
  return status;
}
