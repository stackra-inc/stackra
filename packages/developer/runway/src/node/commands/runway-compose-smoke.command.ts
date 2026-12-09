/**
 * Stackra file contract:
 * Purpose: `RunwayComposeSmokeCommand`, `runway compose smoke [--env <env>]` (`compose:smoke`; loop 1 step 10,
 *          STA-3273): boots the built app image with no network, read-only and non-root (`composeSmoke`): it must
 *          refuse to start without its variables and answer `/healthz` with placeholders. `up` runs the same first.
 *          When the root runway names a host for the environment (`targets.compose.hosts.<env>`), the image is smoked
 *          there, over SSH, with the deploy lock held (`onComposeHost`).
 * Boundary: runs two throwaway containers and removes them; uses no secret. The work is `composeSmoke`'s.
 * Runtime: node
 * Governing contract: the 2026-12-04 loop 1 plan, step 10; questionnaire Z6 and X4 check 10; ADR 0506 (decision 8);
 *                     ADR 0352 (decision 3); STA-3273.
 */
import { Command, Option, type CommandIo } from "@stackra/console";
import { Str } from "@stackra/validation";

import { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";
import { composeHostAt } from "#node/functions/compose-host-at.function";
import { composeSmoke } from "#node/functions/compose-smoke.function";
import { onComposeHost } from "#node/functions/on-compose-host.function";
import { openComposeHost } from "#node/functions/open-compose-host.function";
import { readComposeContext } from "#node/functions/read-compose-context.function";
import { repositoryRoot } from "#node/functions/repository-root.function";
import { runProgram } from "#node/functions/run-program.function";
import type { CommandRunner } from "#node/types/command-runner.type";
import type { ComposeSmokeResult } from "#node/types/compose-smoke-result.type";

/** Smokes the built image with no network. */
export class RunwayComposeSmokeCommand extends Command({
  name: "compose:smoke",
  bin: true,
  description:
    "Boot the built image with no network: it must refuse to start without its variables and answer /healthz",
  examples: ["runway compose smoke", "runway compose smoke --json"],
}) {
  /** The environment to deploy. */
  @Option({
    description: "The environment (default production); it must ship its services to compose",
  })
  @Str
  env = COMPOSE_DEPLOY.environment;

  /** An image to run instead of the pinned or built one. */
  @Option({
    description:
      "Run this image (<repository>@sha256:<digest>) instead of the pinned or last built one",
  })
  @Str
  image?: string;

  /** The runner `docker` goes through; a test replaces it. */
  run = runProgram;

  /** Opens the SSH connection to the environment's host (`openComposeHost`); a test replaces it. */
  openHost: typeof openComposeHost = openComposeHost;

  /** Smokes and returns the findings (the `--json` data). */
  async handle(io: CommandIo): Promise<ComposeSmokeResult> {
    const root = repositoryRoot(io.cwd);
    const log = (line: string): void => io.output.line(line);
    const { host, local } = composeHostAt(root, this.env);
    /** Smokes through `run`. */
    const smoke = (run: CommandRunner) =>
      composeSmoke(readComposeContext(root, this.env), {
        run,
        log,
        ...(this.image === undefined ? {} : { image: this.image }),
      });
    if (host === undefined) return smoke(this.run);
    return onComposeHost(
      host,
      local,
      {
        holder: `runway compose smoke at ${new Date().toISOString()}`,
        // The host's last build is the image smoked.
        facts: true,
        log,
        open: this.openHost,
      },
      (connection) => smoke(connection.run),
    );
  }
}
