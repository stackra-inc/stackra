/**
 * Stackra file contract:
 * Purpose: `RunwayComposeBuildCommand`, `runway compose build [--env <env>]` (`compose:build`; loop 1 step 10,
 *          STA-3273): builds the group's app image from the clean export in `.stackra/build/app/` (`composeBuild`):
 *          the builder image with the pinned runtime engine, the pinned production install, the engine image, then the
 *          multi-stage, non-root app image with its `/healthz` check, recorded in `.stackra/deploy/compose/<env>/image.json`.
 * Boundary: runs `docker` on this host only; pushes nothing and deploys nothing. The engine runs only inside the
 *           builder container. The work is `composeBuild`'s; this class parses options and prints.
 * Runtime: node
 * Governing contract: the 2026-12-04 loop 1 plan, step 10; ADR 0506 (decision 8: Runway commands on the console).
 */
import { Command, Option, type CommandIo } from "@stackra/console";
import { Str } from "@stackra/validation";

import { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";
import { composeBuild } from "#node/functions/compose-build.function";
import { readComposeContext } from "#node/functions/read-compose-context.function";
import { repositoryRoot } from "#node/functions/repository-root.function";
import { runProgram } from "#node/functions/run-program.function";
import type { ComposeImage } from "#node/types/compose-image.type";

/** Builds the Compose target's app image. */
export class RunwayComposeBuildCommand extends Command({
  name: "compose:build",
  bin: true,
  description:
    "Build the app image for the Compose target from the build folder: pinned engine, production install, non-root",
  examples: ["runway compose build", "runway compose build --env production --json"],
}) {
  /** The environment to deploy. */
  @Option({
    description: "The environment (default production); it must ship its services to compose",
  })
  @Str
  env = COMPOSE_DEPLOY.environment;

  /** The runner `docker` goes through; a test replaces it. */
  run = runProgram;

  /** Builds and returns the image record (the `--json` data). */
  async handle(io: CommandIo): Promise<ComposeImage> {
    const context = readComposeContext(repositoryRoot(io.cwd), this.env);
    return composeBuild(context, { run: this.run, log: (line) => io.output.line(line) });
  }
}
