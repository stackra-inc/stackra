/**
 * Stackra file contract:
 * Purpose: `RunwayComposeUpCommand`, `runway compose up [--env <env>]` (`compose:up`; loop 1 step 10, STA-3273):
 *          checks the secrets file, renders, smokes the image with no network, then starts the group on this Docker
 *          host: Postgres, the roles one-off, the queue, the migrate one-off, then the app with its in-process
 *          scheduler (`composeUp`), and prints each service's state.
 * Boundary: runs `docker compose` on this host only; it is not the cloud deploy or the promote path, which it never
 *           calls. The work is `composeUp`'s.
 * Runtime: node
 * Governing contract: the 2026-12-04 loop 1 plan, step 10 and item A3; ADR 0352 (decision 3); ADR 0506 (decision 8).
 */
import { Command, Option, type CommandIo } from "@stackra/console";
import { Str } from "@stackra/validation";

import { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";
import { composeUp } from "#node/functions/compose-up.function";
import { readComposeContext } from "#node/functions/read-compose-context.function";
import { repositoryRoot } from "#node/functions/repository-root.function";
import { runProgram } from "#node/functions/run-program.function";

/** Starts the group on this Docker host. */
export class RunwayComposeUpCommand extends Command({
  name: "compose:up",
  bin: true,
  description:
    "Smoke the image with no network, then start Postgres, roles, queue, migrations and the app on this host",
  examples: ["runway compose up", "runway compose up --env production"],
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

  /** Starts the group and returns each service's state (the `--json` data). */
  async handle(io: CommandIo): Promise<{ services: string[] }> {
    const context = readComposeContext(repositoryRoot(io.cwd), this.env);
    const status = await composeUp(context, {
      run: this.run,
      log: (line) => io.output.line(line),
      ...(this.image === undefined ? {} : { image: this.image }),
    });
    const services = status.split("\n").filter((line) => line !== "");
    if (!io.json) for (const line of services) io.output.line(line);
    return { services };
  }
}
