/**
 * Stackra file contract:
 * Purpose: `zitadelStackOf(key, stack, resources)`, the `zitadel` Compose recipe (STA-3273): from a stack that says
 *          `recipe: zitadel` and its `zitadel` block, the stack Runway deploys. One service, ZITADEL, whose
 *          database is a `figentra-data` resource of the same runway (Figentra Data, ADR 0544):
 *          - it connects with the database's migrator login, read whole from the vault as `<RESOURCE>_MIGRATOR_URL`
 *            (every data node's direct endpoint, TLS required), because ZITADEL runs its own schema setup;
 *          - every session acts as the database's owner role (`PGOPTIONS=-c role=<db>_owner`), so the tables
 *            ZITADEL creates belong to the owner and survive a rotation of the migrator's `_a` and `_b` logins;
 *          - the stack's vault folder is the one Runway writes those credentials to (`<data vault path>/migrator`),
 *            so the master key and the first-instance token sit beside them;
 *          - the health check is `zitadel ready`, the tunnel reaches port 8080 over HTTP/2 at the domain, and the
 *            first-instance machine user's token is an output copied into the vault by name.
 * Boundary: pure; reads the stack's own block and the runway's `resources`, writes nothing. It answers the stack
 *           layer (every value overridable: the runway's own stack keys are laid over it) and every problem at its
 *           path. A recipe stack runs in exactly one environment, since its database, owner role and domain are that
 *           environment's. Names only: no secret value is read or produced.
 * Runtime: isomorphic
 * Governing contract: owner ruling of 2026-12-09 (ZITADEL on Hetzner by Runway, Figentra Data as its Postgres);
 *                     ADR 0544 (decisions 6 and 7: roles and vault paths); ADR 0173; STA-3273; STA-3856.
 */
import { COMPOSE_STACK_DEFAULTS } from "#core/constants/compose-stack-defaults.constant";
import { ZITADEL_RECIPE } from "#core/constants/zitadel-recipe.constant";
import { ZITADEL_RECIPE_SCHEMA } from "#core/constants/zitadel-recipe-schema.constant";
import { DataRoleKind } from "#core/enums/data-role-kind.enum";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { dataDatabaseName } from "#core/functions/data-database-name.function";
import { dataRoleName } from "#core/functions/data-role-name.function";
import { dataRoleProfile } from "#core/functions/data-role-profile.function";
import { dataSecretNames } from "#core/functions/data-secret-names.function";
import { issuesOf } from "#core/functions/issues-of.function";
import { parseDataDatabase } from "#core/functions/parse-data-database.function";
import type { DataDatabase } from "#core/types/data-database.type";
import type { RunwayIssue } from "#core/types/runway-issue.type";
import type { ZitadelRecipeSettings } from "#core/types/zitadel-recipe-settings.type";

/** A plain object as YAML parses a mapping. */
function isMapping(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The stack layer, or the problems that stop it. */
type ZitadelStack =
  | { readonly stack: Record<string, unknown>; readonly issues: readonly [] }
  | { readonly stack?: undefined; readonly issues: readonly RunwayIssue[] };

/**
 * The stack the `zitadel` recipe gives `key`.
 *
 * @param key - the stack's key in `targets.compose.stacks`.
 * @param stack - the stack as the runway writes it (with `recipe` and `zitadel`), not yet checked.
 * @param resources - the runway's `resources`, not yet checked.
 * @example
 * zitadelStackOf("identity", { recipe: "zitadel", host: "ops", environments: ["staging"],
 *   zitadel: { domain: "id.{environment}.example.com", database: "zitadel-db" } }, root.resources).stack;
 * // { vault: { project: "figentra-os", path: "/runtime/identity/db/migrator" }, services: { zitadel: { … } }, … }
 */
export function zitadelStackOf(
  key: string,
  stack: Record<string, unknown>,
  resources: unknown,
): ZitadelStack {
  const at = `targets.compose.stacks.${key}`;
  const issues: RunwayIssue[] = [];

  const environments = stack["environments"];
  const environment =
    Array.isArray(environments) && environments.length === 1 && typeof environments[0] === "string"
      ? environments[0]
      : undefined;
  if (environment === undefined)
    issues.push({
      path: `${at}.environments`,
      message:
        "A zitadel recipe stack runs in exactly one environment (its database, owner role and domain are that environment's); declare one stack per environment",
    });

  const parsed = ZITADEL_RECIPE_SCHEMA.safeParse(stack["zitadel"]);
  if (!parsed.success) {
    issues.push(
      ...(stack["zitadel"] === undefined
        ? [
            {
              path: `${at}.zitadel`,
              message: "The zitadel recipe needs its zitadel block (domain, database)",
            },
          ]
        : issuesOf(parsed.error).map((issue) => ({
            ...issue,
            path: [`${at}.zitadel`, issue.path].filter(Boolean).join("."),
          }))),
    );
    return { issues };
  }
  const settings = parsed.data;

  const database = databaseOf(settings, resources, at, issues);
  if (environment === undefined || database === undefined) return { issues };

  const name = settings.database;
  if (database.cluster[environment] === undefined)
    issues.push({
      path: `resources.${name}.data.cluster`,
      message: `Names no Figentra Data cluster for ${environment}, where stack ${key} runs`,
    });
  const migrator = dataRoleProfile(database, DataRoleKind.Migrator);
  if (!migrator.enabled)
    issues.push({
      path: `resources.${name}.data.roles.migrator.enabled`,
      message: `ZITADEL connects with the migrator login of ${name}, so it must stay enabled`,
    });
  else if (
    migrator.connectionLimit !== -1 &&
    migrator.connectionLimit < settings.maxOpenConnections
  )
    issues.push({
      path: `resources.${name}.data.roles.migrator.connectionLimit`,
      message: `${migrator.connectionLimit} is below ZITADEL's pool of ${settings.maxOpenConnections} (${at}.zitadel.maxOpenConnections); raise it`,
    });
  let live: string | undefined;
  try {
    live = dataDatabaseName(database, environment);
  } catch (error) {
    if (!(error instanceof RunwayInvalidError)) throw error;
    issues.push(
      ...error.issues.map((issue) => ({
        ...issue,
        path: `resources.${name}.data.${issue.path}`,
      })),
    );
  }
  if (issues.length > 0 || live === undefined) return { issues };

  return { stack: stackOf(stack, settings, database, environment, live), issues: [] };
}

/** The `figentra-data` database the recipe names, parsed, or undefined with its problems pushed. */
function databaseOf(
  settings: ZitadelRecipeSettings,
  resources: unknown,
  at: string,
  issues: RunwayIssue[],
): DataDatabase | undefined {
  const name = settings.database;
  const resource = isMapping(resources) ? resources[name] : undefined;
  if (!isMapping(resource)) {
    issues.push({
      path: `${at}.zitadel.database`,
      message: `No resource ${name} in resources: declare it as kind: postgres, engine: figentra-data`,
    });
    return undefined;
  }
  if (resource["kind"] !== "postgres" || resource["engine"] !== "figentra-data") {
    issues.push({
      path: `${at}.zitadel.database`,
      message: `${name} must be a postgres resource with engine: figentra-data (ZITADEL's database is on Figentra Data)`,
    });
    return undefined;
  }
  try {
    return parseDataDatabase(name, resource["data"]);
  } catch (error) {
    if (!(error instanceof RunwayInvalidError)) throw error;
    issues.push(
      ...error.issues.map((issue) => ({
        ...issue,
        path: [`resources.${name}.data`, issue.path].filter(Boolean).join("."),
      })),
    );
    return undefined;
  }
}

/** The stack layer itself. */
function stackOf(
  stack: Record<string, unknown>,
  settings: ZitadelRecipeSettings,
  database: DataDatabase,
  environment: string,
  live: string,
): Record<string, unknown> {
  const domain = settings.domain.replaceAll("{environment}", environment);
  const credentials = dataSecretNames(database.resource, DataRoleKind.Migrator);
  // The ingress service must join the ingress network; a stack may name another one.
  const ingress = isMapping(stack["ingress"]) ? stack["ingress"] : {};
  const ingressNetwork =
    typeof ingress["network"] === "string"
      ? ingress["network"]
      : COMPOSE_STACK_DEFAULTS.ingressNetwork;
  const networks = [
    ...new Set([ingressNetwork, ...(settings.network === undefined ? [] : [settings.network])]),
  ];
  const folder = ZITADEL_RECIPE.machinekeyFolder;
  return {
    vault: { project: database.vault.project, path: `${database.vault.path}/migrator` },
    services: {
      [ZITADEL_RECIPE.service]: {
        image: settings.image,
        command: [...ZITADEL_RECIPE.command],
        environment: {
          ZITADEL_EXTERNALDOMAIN: domain,
          ZITADEL_EXTERNALPORT: ZITADEL_RECIPE.externalPort,
          ZITADEL_DATABASE_POSTGRES_MAXOPENCONNS: settings.maxOpenConnections,
          ZITADEL_DATABASE_POSTGRES_MAXIDLECONNS: Math.ceil(settings.maxOpenConnections / 2),
          // pgx reads PGOPTIONS under the DSN: every session acts as the owner, which owns what setup creates.
          PGOPTIONS: `-c role=${dataRoleName(live, DataRoleKind.Owner)}`,
          ZITADEL_FIRSTINSTANCE_PATPATH: `${folder}/pat`,
          ZITADEL_FIRSTINSTANCE_ORG_MACHINE_MACHINE_USERNAME: ZITADEL_RECIPE.machineUser,
          ZITADEL_FIRSTINSTANCE_ORG_MACHINE_MACHINE_NAME: ZITADEL_RECIPE.machineName,
          ZITADEL_DEFAULTINSTANCE_FEATURES_LOGINV2_REQUIRED: settings.loginV2,
        },
        secrets: {
          ZITADEL_MASTERKEY: settings.masterKey,
          // The migrator's direct URL, as Runway wrote it: every data node, the database, TLS required.
          ZITADEL_DATABASE_POSTGRES_DSN: credentials.url,
        },
        volumes: [`${ZITADEL_RECIPE.machinekeyVolume}:${folder}`],
        healthcheck: {
          ...ZITADEL_RECIPE.healthcheck,
          test: [...ZITADEL_RECIPE.healthcheck.test],
        },
        networks,
        memory: settings.memory,
        user: ZITADEL_RECIPE.user,
      },
    },
    outputs: {
      [settings.bootstrapOutput]: { service: ZITADEL_RECIPE.service, file: `${folder}/pat` },
    },
    ingress: {
      hostname: domain,
      service: ZITADEL_RECIPE.service,
      port: ZITADEL_RECIPE.port,
      protocol: ZITADEL_RECIPE.protocol,
    },
    health: { timeoutSeconds: ZITADEL_RECIPE.healthTimeoutSeconds },
  };
}
