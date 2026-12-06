/**
 * Stackra file contract:
 * Purpose: `readComposeContext(root, environment)`, the context every Compose command starts from (loop 1 step 10,
 *          STA-3273). It reads the runways (`readRunways`: the root resolved with Runway's defaults and the hosting
 *          preset), checks that the environment ships its services to `compose`, takes the environment's overrides
 *          (`infra.gateway.port`, `infra.app.replicas`, `infra.postgres.image`, `infra.nsq.image`) over Runway's
 *          defaults, gives the environment its own folder (`.stackra/deploy/compose/<env>/`), collects the
 *          secret names the `services/` members declare, and reads the build folder's facts
 *          (`.stackra/build/app/stackra-build.json`, written by gen's exporter) against `BUILD_FACTS_SCHEMA`.
 * Boundary: read-only; reads the runway files and the facts file, never a secret value, and reaches no network. It
 *           throws `RunwayUnresolvedError` when the environment is not in the runway or does not ship to `compose`,
 *           or when the build folder has not been exported, and `RunwayInvalidError` when the facts file does not
 *           match the schema, naming each path.
 * Runtime: node
 * Governing contract: the 2026-12-04 loop 1 plan, step 10 and item A42 (the runway holds only what differs);
 *                     ADR 0296; ADR 0352 (gen is Runway's build step).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { BUILD_FACTS_SCHEMA } from "#core/constants/build-facts-schema.constant";
import { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";
import { COMPOSE_IMAGES } from "#core/constants/compose-images.constant";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { readRunways } from "#node/functions/read-runways.function";
import type { ComposeContext } from "#node/types/compose-context.type";

/** The parts of an environment's `infra` block the Compose target reads. */
type ComposeInfra = {
  readonly gateway?: { readonly port?: unknown };
  readonly postgres?: { readonly image?: unknown };
  readonly nsq?: { readonly image?: unknown };
  readonly app?: { readonly replicas?: unknown };
};

/** `value` when it is a non-empty string, else `fallback`. */
function stringOr(value: unknown, fallback: string): string {
  return typeof value === "string" && value !== "" ? value : fallback;
}

/**
 * The Compose context of `environment`.
 *
 * @param root - the absolute repository root.
 * @param environment - the environment to deploy (`production` by default in the commands).
 * @throws RunwayUnresolvedError when the environment is missing, does not ship to compose, or has no build folder.
 * @throws RunwayInvalidError when the build facts do not match the schema.
 * @example
 * readComposeContext("/work/acme", "production").facts.services; // ["catalogue", "channels"]
 */
export function readComposeContext(root: string, environment: string): ComposeContext {
  const runways = readRunways(root);
  const block = runways.root.environments?.[environment] as
    | { readonly destinations?: Readonly<Record<string, string>>; readonly infra?: ComposeInfra }
    | undefined;
  if (block === undefined)
    throw new RunwayUnresolvedError(
      `runway.yaml has no environment ${environment}; name one the root runway has (\`stackra runway show --resolved\`)`,
    );
  const destination = block.destinations?.["services"];
  if (destination !== "compose")
    throw new RunwayUnresolvedError(
      `${environment} ships its services to ${destination ?? "nowhere"}, not compose; set \`hosting: compose\` or environments.${environment}.destinations.services: compose`,
    );

  const infra = block.infra ?? {};
  const port = infra.gateway?.port;
  const hostPort =
    typeof port === "number"
      ? port
      : (COMPOSE_DEPLOY.hostPorts[environment] ?? COMPOSE_DEPLOY.hostPort + 300);
  const replicas = infra.app?.replicas;
  const memberSecrets = [
    ...new Set(
      runways.members
        .filter((member) => member.folder === "services")
        .flatMap((member) => member.runway.secrets ?? []),
    ),
  ];

  const buildDir = join(root, COMPOSE_DEPLOY.buildFolder, COMPOSE_DEPLOY.group);
  const factsPath = join(buildDir, COMPOSE_DEPLOY.buildFactsFile);
  if (!existsSync(factsPath))
    throw new RunwayUnresolvedError(
      `${COMPOSE_DEPLOY.buildFolder}/${COMPOSE_DEPLOY.group} has no ${COMPOSE_DEPLOY.buildFactsFile}: export the build folder first (experimental: \`experimentalExportBuildFolder\` of @stackra/gen/node; not a CLI step yet)`,
    );
  const parsed = BUILD_FACTS_SCHEMA.safeParse(JSON.parse(readFileSync(factsPath, "utf8")));
  if (!parsed.success)
    throw new RunwayInvalidError(
      `${COMPOSE_DEPLOY.buildFolder}/${COMPOSE_DEPLOY.group}/${COMPOSE_DEPLOY.buildFactsFile}`,
      parsed.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
    );

  return {
    root,
    project: runways.root.project ?? "stackra",
    environment,
    // One folder per environment: its own Compose file, project, secrets file and image record (review H2).
    deployDir: join(root, COMPOSE_DEPLOY.folder, environment),
    buildDir,
    hostPort,
    replicas: typeof replicas === "number" ? replicas : COMPOSE_DEPLOY.replicas,
    baseUrl: `http://127.0.0.1:${hostPort}`,
    postgresImage: stringOr(infra.postgres?.image, COMPOSE_IMAGES.postgres),
    nsqImage: stringOr(infra.nsq?.image, COMPOSE_IMAGES.nsq),
    facts: parsed.data,
    memberSecrets,
  };
}
