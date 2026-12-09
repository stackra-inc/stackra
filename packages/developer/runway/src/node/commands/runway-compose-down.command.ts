/**
 * Stackra file contract:
 * Purpose: `RunwayComposeDownCommand`, `runway compose down [--env <env>] [--volumes] [--images]` (`compose:down`; loop
 *          1 step 10, STA-3273): stops and removes the group's Compose project; `--volumes` also removes its data and
 *          `--images` the app and builder images (`composeDown`). When the root runway names a host for the environment
 *          (`targets.compose.hosts.<env>`), it stops the group there, over SSH, with the deploy lock held
 *          (`onComposeHost`).
 * Boundary: touches only this project's containers, network and volumes and the two images it names; never a prune.
 *           The work is `composeDown`'s.
 * Runtime: node
 * Governing contract: the 2026-12-04 loop 1 plan, step 10; ADR 0506 (decision 8); ADR 0352 (decision 3); STA-3273.
 */
import { Command, Option, type CommandIo } from "@stackra/console";
import { Str } from "@stackra/validation";

import { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";
import { composeDown } from "#node/functions/compose-down.function";
import { composeHostAt } from "#node/functions/compose-host-at.function";
import { onComposeHost } from "#node/functions/on-compose-host.function";
import { openComposeHost } from "#node/functions/open-compose-host.function";
import { readComposeContext } from "#node/functions/read-compose-context.function";
import { repositoryRoot } from "#node/functions/repository-root.function";
import { runProgram } from "#node/functions/run-program.function";
import type { CommandRunner } from "#node/types/command-runner.type";

/** Stops the group's Compose project. */
export class RunwayComposeDownCommand extends Command({
  name: "compose:down",
  bin: true,
  description:
    "Stop the Compose project; --volumes removes its data, --images its app and builder images",
  examples: ["runway compose down", "runway compose down --volumes --images"],
}) {
  /** The environment to deploy. */
  @Option({
    description: "The environment (default production); it must ship its services to compose",
  })
  @Str
  env = COMPOSE_DEPLOY.environment;

  /** Also remove the named volumes (the database and queue data). */
  @Option({
    description: "Also remove the project's volumes: the database and queue data are deleted",
  })
  volumes = false;

  /** Also remove the app and builder images. */
  @Option({ description: "Also remove the app image and the builder image" })
  images = false;

  /** The runner `docker` goes through; a test replaces it. */
  run = runProgram;

  /** Opens the SSH connection to the environment's host (`openComposeHost`); a test replaces it. */
  openHost: typeof openComposeHost = openComposeHost;

  /** Stops the project and resolves with 0. */
  async handle(io: CommandIo): Promise<number> {
    const root = repositoryRoot(io.cwd);
    const log = (line: string): void => io.output.line(line);
    const { host, local } = composeHostAt(root, this.env);
    /** Stops the project through `run`. */
    const down = (run: CommandRunner) =>
      composeDown(readComposeContext(root, this.env), {
        run,
        log,
        volumes: this.volumes,
        images: this.images,
      });
    if (host === undefined) await down(this.run);
    else
      await onComposeHost(
        host,
        local,
        {
          holder: `runway compose down at ${new Date().toISOString()}`,
          // The host's last build names the project's services.
          facts: true,
          log,
          open: this.openHost,
        },
        (connection) => down(connection.run),
      );
    return 0;
  }
}
