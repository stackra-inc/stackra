/**
 * Stackra file contract:
 * Purpose: `RunwayComposeRenderCommand`, `runway compose render [--env <env>] [--image <reference>]`
 *          (`compose:render`; loop 1 step 10, STA-3273): writes `.stackra/deploy/compose/<env>/compose.yaml` (every image
 *          pinned) and `roles.sql` from the root runway, the member runways and the build facts (`composeRender`), and
 *          prints the secret names the secrets file must hold.
 * Boundary: writes files only; starts nothing and reads no secret value. The work is `composeRender`'s.
 * Runtime: node
 * Governing contract: the 2026-12-04 loop 1 plan, step 10; ADR 0506 (decision 8); ADR 0173 (names only).
 */
import { Command, Option, type CommandIo } from "@stackra/console";
import { Str } from "@stackra/validation";

import { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";
import { composeRender } from "#node/functions/compose-render.function";
import { readComposeContext } from "#node/functions/read-compose-context.function";
import { repositoryRoot } from "#node/functions/repository-root.function";

/** Renders the Compose files. */
export class RunwayComposeRenderCommand extends Command({
  name: "compose:render",
  bin: true,
  description:
    "Write the Compose file (images pinned) and the database roles SQL into .stackra/deploy/compose/<env>/",
  examples: [
    "runway compose render",
    "runway compose render --image registry.example.com/acme@sha256:<digest>",
  ],
}) {
  /** The environment to deploy. */
  @Option({
    description: "The environment (default production); it must ship its services to compose",
  })
  @Str
  env = COMPOSE_DEPLOY.environment;

  /** The images to pin instead of the last build's. */
  @Option({
    description:
      "Pin these images instead of the last build's: <repository>@sha256:<digest> for an app of one member, else <member>=<image>,…",
  })
  @Str
  image?: string;

  /** Renders and returns the services and secret names (the `--json` data). */
  handle(io: CommandIo): { services: string[]; secretNames: readonly string[] } {
    const context = readComposeContext(repositoryRoot(io.cwd), this.env);
    const plan = composeRender(context, this.image);
    const services = Object.keys(plan.document?.services ?? {});
    if (!io.json) {
      io.output.line(
        `wrote ${COMPOSE_DEPLOY.folder}/${this.env}/${COMPOSE_DEPLOY.composeFile}: ${services.join(", ")}`,
      );
      if (plan.rolesSql !== undefined)
        io.output.line(`wrote ${COMPOSE_DEPLOY.folder}/${this.env}/${COMPOSE_DEPLOY.rolesFile}`);
      io.output.line(`the secrets file needs: ${plan.secretNames.join(", ")}`);
    }
    return { services, secretNames: plan.secretNames };
  }
}
