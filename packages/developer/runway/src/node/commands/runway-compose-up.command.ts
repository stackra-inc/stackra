/**
 * Stackra file contract:
 * Purpose: `RunwayComposeUpCommand`, `runway compose up [--env <env>]` (`compose:up`; loop 1 step 10, STA-3273):
 *          checks the secrets file, renders, smokes the image with no network, then starts the group on this Docker
 *          host: Postgres, the roles one-off, the queue, the migrate one-off, then the app with its in-process
 *          scheduler (`composeUp`), and prints each service's state. `--image` runs given images (one per member for an
 *          app of several: `<member>=<image>,…`); `--rollback previous|<at>` runs every member's image of one recorded
 *          good up together. When the root runway names a host for the environment (`targets.compose.hosts.<env>`), the
 *          group starts there, over SSH, with the deploy lock held, the host's secrets file checked and its records
 *          read back and kept there (`onComposeHost`).
 * Boundary: runs `docker compose` on this host, or on the runway's host over SSH; it is not the cloud deploy or the
 *           promote path, which it never calls. The work is `composeUp`'s.
 * Runtime: node
 * Governing contract: the 2026-12-04 loop 1 plan, step 10 and item A3; ADR 0352 (decision 3); ADR 0506 (decision 8);
 *                     STA-3273.
 */
import { Command, Option, type CommandIo } from "@stackra/console";
import { Str } from "@stackra/validation";

import { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";
import { composeHostAt } from "#node/functions/compose-host-at.function";
import { composeUp } from "#node/functions/compose-up.function";
import { onComposeHost } from "#node/functions/on-compose-host.function";
import { openComposeHost } from "#node/functions/open-compose-host.function";
import { readComposeContext } from "#node/functions/read-compose-context.function";
import { repositoryRoot } from "#node/functions/repository-root.function";
import { runProgram } from "#node/functions/run-program.function";
import type { CommandRunner } from "#node/types/command-runner.type";

/** Starts the group on this Docker host. */
export class RunwayComposeUpCommand extends Command({
  name: "compose:up",
  bin: true,
  description:
    "Smoke the image with no network, then start Postgres, roles, queue, migrations and the app on this host",
  examples: [
    "runway compose up",
    "runway compose up --env production",
    "runway compose up --rollback previous",
  ],
}) {
  /** The environment to deploy. */
  @Option({
    description: "The environment (default production); it must ship its services to compose",
  })
  @Str
  env = COMPOSE_DEPLOY.environment;

  /** The images to run instead of the pinned or built ones. */
  @Option({
    description:
      "Run these images instead of the pinned or last built ones: <repository>@sha256:<digest> for an app of one member, else <member>=<image>,…",
  })
  @Str
  image?: string;

  /** A recorded good up to roll back to. */
  @Option({
    description:
      "Roll every member back together to a recorded good up: previous, or an `at` time deploys.jsonl lists",
  })
  @Str
  rollback?: string;

  /** The runner `docker` goes through; a test replaces it. */
  run = runProgram;

  /** Opens the SSH connection to the environment's host (`openComposeHost`); a test replaces it. */
  openHost: typeof openComposeHost = openComposeHost;

  /** Starts the group and returns each service's state (the `--json` data). */
  async handle(io: CommandIo): Promise<{ services: string[] }> {
    const root = repositoryRoot(io.cwd);
    const log = (line: string): void => io.output.line(line);
    const { host, local } = composeHostAt(root, this.env);
    /** Starts the group through `run`, checking the secrets file with `checkSecrets` when given. */
    const up = (
      run: CommandRunner,
      checkSecrets?: Parameters<typeof composeUp>[1]["checkSecrets"],
    ): Promise<string> =>
      composeUp(readComposeContext(root, this.env), {
        run,
        log,
        ...(this.image === undefined ? {} : { image: this.image }),
        ...(this.rollback === undefined ? {} : { rollback: this.rollback }),
        ...(checkSecrets === undefined ? {} : { checkSecrets }),
      });
    const status =
      host === undefined
        ? await up(this.run)
        : await onComposeHost(
            host,
            local,
            {
              holder: `runway compose up at ${new Date().toISOString()}`,
              // The host's last build is the one started.
              facts: true,
              log,
              open: this.openHost,
            },
            (connection) => up(connection.run, (context) => connection.checkSecrets(context)),
          );
    const services = status.split("\n").filter((line) => line !== "");
    if (!io.json) for (const line of services) io.output.line(line);
    return { services };
  }
}
