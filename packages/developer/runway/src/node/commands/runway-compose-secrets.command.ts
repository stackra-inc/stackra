/**
 * Stackra file contract:
 * Purpose: `RunwayComposeSecretsCommand`, `runway compose secrets [--env <env>]` (`compose:secrets`; loop 1 step 10,
 *          STA-3273): writes `.stackra/deploy/compose/<env>/secrets.env` with mode 0600 from this command's environment, one
 *          value for each name the plan needs (Runway's three database passwords and the names the member runways
 *          declare): the operator exports them for this one command, or runs it under their secret tool. When the root
 *          runway names a host for the environment (`targets.compose.hosts.<env>`), the file is written there instead,
 *          into `<directory>/<project>/<env>/compose/secrets.env`, sent over SSH's standard input, created 0600 and
 *          renamed over the old one; it never exists on this machine then.
 * Boundary: names only in its output; a value is never printed, generated, committed or passed as an argument (the
 *           folder ignores itself in git). The work is `writeComposeSecrets`'s here and `writeSecrets`'s on a host.
 * Runtime: node
 * Governing contract: ADR 0173; the 2026-12-04 loop 1 plan, step 10; ADR 0506 (decision 8); ADR 0352 (decision 3).
 */
import { Command, Option, type CommandIo } from "@stackra/console";
import { Str } from "@stackra/validation";

import { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";
import { composeHostAt } from "#node/functions/compose-host-at.function";
import { composeSecretsFileOf } from "#node/functions/compose-secrets-file-of.function";
import { openComposeHost } from "#node/functions/open-compose-host.function";
import { readComposeContext } from "#node/functions/read-compose-context.function";
import { repositoryRoot } from "#node/functions/repository-root.function";
import { writeComposeSecrets } from "#node/functions/write-compose-secrets.function";

/** Writes the Compose target's secrets file. */
export class RunwayComposeSecretsCommand extends Command({
  name: "compose:secrets",
  bin: true,
  description:
    "Write the Compose secrets file (mode 0600) from this command's environment, on the environment's host; names only are printed",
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

  /** Opens the SSH connection to the environment's host (`openComposeHost`); a test replaces it. */
  openHost: typeof openComposeHost = openComposeHost;

  /** Writes the file and returns where and the names written (the `--json` data). */
  async handle(io: CommandIo): Promise<{ file: string; names: readonly string[] }> {
    const root = repositoryRoot(io.cwd);
    const { host, local } = composeHostAt(root, this.env);
    const context = readComposeContext(root, this.env);
    let file = `${COMPOSE_DEPLOY.folder}/${this.env}/${COMPOSE_DEPLOY.secretsFile}`;
    let names: readonly string[];
    if (host === undefined) names = writeComposeSecrets(context, this.values);
    else {
      // Every value is checked before anything reaches the host.
      const secrets = composeSecretsFileOf(context, this.values);
      const connection = this.openHost(host, local, { log: (line) => io.output.line(line) });
      try {
        await connection.writeSecrets(secrets.content);
        file = `${connection.destination}:${connection.folders.compose}/${COMPOSE_DEPLOY.secretsFile}`;
      } finally {
        connection.close();
      }
      names = secrets.names;
    }
    if (!io.json) io.output.line(`wrote ${file} (mode 0600): ${names.join(", ")}`);
    return { file, names };
  }
}
