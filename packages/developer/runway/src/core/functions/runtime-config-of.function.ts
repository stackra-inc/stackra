/**
 * Stackra file contract:
 * Purpose: `runtimeConfigOf(input)`, the runtime config the Compose target's image is built with (loop 1 step 10,
 *          STA-3273): the engine's own view of where its resources are on the Compose network. Each database of the
 *          build facts is on the `postgres` service, reached as the app role with its password from the container
 *          variable `STACKRA_DB_APP_PASSWORD`; each topic and subscription is on the `nsqd` service under its own
 *          name; each secret the code reads is the container variable of the same name; and with several members, each
 *          engine service is found at its member's Compose service, `app-<member key>` (`composeMembersOf`). The engine reads this
 *          file inside the image; Runway's Compose file then fills the variables from the secrets file.
 * Boundary: pure; returns a JSON-ready object. It holds host names, role names and variable NAMES, never a value
 *           (each password and secret is a `{ "$env": "<NAME>" }` reference), so it is safe to keep beside the
 *           Compose file. TLS to Postgres is off because the database is only on the Compose network, never
 *           published. The keys are the engine's infra config format (Encore's `infra.schema.json`); this is internal,
 *           and nothing a user reads names the engine (ADR 0517 decisions 11 and 13).
 * Runtime: isomorphic
 * Governing contract: the 2026-12-04 loop 1 plan, step 10 and ruling 1 (the engine is hidden); ADR 0517 (decision 4:
 *                     the self-hosted build); ADR 0173 (names only).
 */
import { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";
import { composeMembersOf } from "#core/functions/compose-members-of.function";
import type { ComposeBuildFacts } from "#core/types/compose-build-facts.type";

/** The address of the engine's infra config schema, so an editor can check the file. */
const SCHEMA = "https://encore.dev/schemas/infra.schema.json";

/**
 * The runtime config of one group's image.
 *
 * @param input - the product, the environment, the published base address and the group's build facts.
 * @example
 * runtimeConfigOf({ project: "acme", environment: "production", baseUrl: "http://127.0.0.1:8080", facts });
 * // { metadata: { app_id: "acme", … }, sql_servers: [{ host: "postgres:5432", … }], pubsub: [{ type: "nsq", … }], … }
 */
export function runtimeConfigOf(input: {
  readonly project: string;
  readonly environment: string;
  readonly baseUrl: string;
  readonly facts: ComposeBuildFacts;
}): Record<string, unknown> {
  const { facts } = input;
  const members = composeMembersOf(facts);
  const password = { $env: COMPOSE_DEPLOY.databaseSecrets.app };
  return {
    $schema: SCHEMA,
    metadata: {
      app_id: input.project,
      env_name: input.environment,
      env_type: input.environment === "production" ? "production" : "development",
      cloud: "self-hosted",
      base_url: input.baseUrl,
    },
    log_config: "info",
    // One process per member: each finds the others by engine service name at their Compose service, named by the
    // member key, `app-<member>` (STA-3273; an adopted engine name differs from its member key).
    ...(members.length > 1
      ? {
          service_discovery: Object.fromEntries(
            members.map(({ member, service }) => [
              service,
              { base_url: `http://app-${member}:${COMPOSE_DEPLOY.containerPort}` },
            ]),
          ),
        }
      : {}),
    graceful_shutdown: { total: 30 },
    ...(facts.databases.length === 0
      ? {}
      : {
          sql_servers: [
            {
              host: "postgres:5432",
              tls_config: { disabled: true },
              databases: Object.fromEntries(
                facts.databases.map((database) => [
                  database.name,
                  { name: database.name, username: COMPOSE_DEPLOY.appRole, password },
                ]),
              ),
            },
          ],
        }),
    ...(facts.topics.length === 0
      ? {}
      : {
          pubsub: [
            {
              type: "nsq",
              hosts: "nsqd:4150",
              topics: Object.fromEntries(
                facts.topics.map((topic) => [
                  topic.name,
                  {
                    name: topic.name,
                    subscriptions: Object.fromEntries(
                      topic.subscriptions.map((name) => [name, { name }]),
                    ),
                  },
                ]),
              ),
            },
          ],
        }),
    ...(facts.secrets.length === 0
      ? {}
      : { secrets: Object.fromEntries(facts.secrets.map((name) => [name, { $env: name }])) }),
  };
}
