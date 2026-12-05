/**
 * Stackra file contract:
 * Purpose: `RunwayComposeSecretsCommand`, `runway compose secrets [--env <env>]` (`compose:secrets`; loop 1 step 10,
 *          STA-3273): writes `.stackra/deploy/compose/<env>/secrets.env` with mode 0600 from this command's environment, one
 *          value for each name the plan needs (Runway's three database passwords and the names the member runways
 *          declare): the operator exports them for this one command, or runs it under their secret tool.
 * Boundary: names only in its output; a value is never printed, generated or committed (the folder ignores itself in
 *           git). The work is `writeComposeSecrets`'s.
 * Runtime: node
 * Governing contract: ADR 0173; the 2026-12-04 loop 1 plan, step 10; ADR 0506 (decision 8).
 */
import { Command, Option, type CommandIo } from "@stackra/console";
import { Str } from "@stackra/validation";

import { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";
import { readComposeContext } from "#node/functions/read-compose-context.function";
import { repositoryRoot } from "#node/functions/repository-root.function";
import { writeComposeSecrets } from "#node/functions/write-compose-secrets.function";

/** Writes the Compose target's secrets file. */
export class RunwayComposeSecretsCommand extends Command({
  name: "compose:secrets",
  bin: true,
  description:
    "Write the Compose secrets file (mode 0600) from this command's environment; names only are printed",
  examples: ["STACKRA_DB_ADMIN_PASSWORD=… runway compose secrets", "runway compose secrets --json"],
}) {
  /** The environment to deploy. */
  @Option({
    description: "The environment (default production); it must ship its services to compose",
  })
  @Str
  env = COMPOSE_DEPLOY.environment;

  /** Where the values come from; a test replaces it. */
  values: Readonly<Record<string, string | undefined>> = process.env;

  /** Writes the file and returns the names written (the `--json` data). */
  handle(io: CommandIo): { file: string; names: readonly string[] } {
    const context = readComposeContext(repositoryRoot(io.cwd), this.env);
    const names = writeComposeSecrets(context, this.values);
    const file = `${COMPOSE_DEPLOY.folder}/${this.env}/${COMPOSE_DEPLOY.secretsFile}`;
    if (!io.json) io.output.line(`wrote ${file} (mode 0600): ${names.join(", ")}`);
    return { file, names };
  }
}
