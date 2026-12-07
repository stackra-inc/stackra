/**
 * Stackra file contract:
 * Purpose: `servicePrincipalPlan(root, members, environment)`, what `runway principals <env>` does (STA-3586): each
 *          `service_principal` resource of the root runway, with its service account's user name in `environment`
 *          and, when a member of this repository calls with it (`caller`), that member's Worker in `environment` and
 *          the secret its key file goes into (its `identity.service_tokens.keySecret`, else
 *          `IDENTITY_SERVICE_ACCOUNT_KEY`); and, per service member, the principals it accepts calls from (the
 *          `service_principal` resources its `uses` names).
 * Boundary: pure; parsed runways in, plain data out; it looks nothing up. Refuses with a `RunwayInvalidError` a caller
 *           that is no service member, one whose environment does not send services to `cloudflare-workers` or that
 *           `targets.cloudflare-workers.members` does not list (a key file is written only as a Worker secret now),
 *           and a key secret name that is not SCREAMING_SNAKE. A `uses` naming no resource is `runtimePlan`'s and
 *           validate's to refuse; here it is skipped.
 * Runtime: isomorphic
 * Governing contract: ADR 0209 (decision 3); ADR 0493 (decision 1: `uses`); ADR 0542 (decisions 2 and 8); STA-3586.
 */
import { SERVICE_PRINCIPAL_SETTINGS } from "#core/constants/service-principal-settings.constant";
import { WORKER_SERVICE_SETTINGS_SCHEMA } from "#core/constants/worker-service-settings-schema.constant";
import { ResourceKind } from "#core/enums/resource-kind.enum";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { serviceAccountNameOf } from "#core/functions/service-account-name-of.function";
import { workerNameOf } from "#core/functions/worker-name-of.function";
import type { RootRunway } from "#core/types/root-runway.type";
import type { ServiceRunway } from "#core/types/service-runway.type";
import type { PlannedServicePrincipal } from "#core/types/planned-service-principal.type";
import type { ServicePrincipalPlan } from "#core/types/service-principal-plan.type";

/** The destination a key file can be written into now. */
const WORKERS = "cloudflare-workers";

/** A secret name a Worker accepts and `ServiceTokensConfig.keySecret` allows. */
const SECRET_NAME = /^[A-Z][A-Z0-9_]*$/;

/** The key secret `member` reads in `environment`: its own `identity.service_tokens.keySecret`, else the default. */
function keySecretOf(runway: ServiceRunway, environment: string, member: string): string {
  const environments = runway.environments as Readonly<
    Record<
      string,
      { readonly config?: Readonly<Record<string, Readonly<Record<string, unknown>>>> }
    >
  >;
  const named =
    environments[environment]?.config?.[SERVICE_PRINCIPAL_SETTINGS.tokensConfig]?.["keySecret"];
  if (named === undefined) return SERVICE_PRINCIPAL_SETTINGS.keySecret;
  if (typeof named !== "string" || !SECRET_NAME.test(named))
    throw new RunwayInvalidError(`${member}/runway.yaml`, [
      {
        path: `environments.${environment}.config.${SERVICE_PRINCIPAL_SETTINGS.tokensConfig}.keySecret`,
        message: "Expected a secret name (UPPER_SNAKE)",
      },
    ]);
  return named;
}

/**
 * The calling member's Worker and key secret.
 *
 * @throws RunwayInvalidError when the caller cannot hold a key file in `environment`.
 */
function callerOf(
  root: RootRunway,
  members: Readonly<Record<string, ServiceRunway>>,
  environment: string,
  resource: string,
  member: string,
): NonNullable<PlannedServicePrincipal["caller"]> {
  const path = `resources.${resource}.caller`;
  const runway = members[member];
  if (runway === undefined)
    throw new RunwayInvalidError("runway.yaml", [
      { path, message: `${member} is not a service member of this repository` },
    ]);
  const destination =
    root.environments[environment as keyof RootRunway["environments"]]?.destinations?.["services"];
  if (destination !== WORKERS)
    throw new RunwayInvalidError("runway.yaml", [
      {
        path,
        message: `${environment} sends services to ${destination ?? "the default destination"}: a key file is written only as a Worker secret (${WORKERS})`,
      },
    ]);
  const entry = root.targets?.[WORKERS]?.members?.[member] as
    | { readonly service?: unknown }
    | undefined;
  if (entry === undefined)
    throw new RunwayInvalidError("runway.yaml", [
      { path, message: `${member} is not listed in targets.${WORKERS}.members` },
    ]);
  const { name } = WORKER_SERVICE_SETTINGS_SCHEMA.parse(entry.service ?? {});
  return {
    member,
    worker: workerNameOf(name, member, environment),
    secret: keySecretOf(runway, environment, member),
  };
}

/**
 * The service principals of `environment`.
 *
 * @param root - the parsed root runway (its layers applied).
 * @param members - the parsed service member runways, by member key.
 * @param environment - the runway environment (`production`).
 * @throws RunwayInvalidError when a caller cannot hold its key file in `environment`, naming the path.
 * @example
 * servicePrincipalPlan(root, { payments, notifications }, "production").principals[0]?.account;
 * // "svc.pay.payments.production"
 */
export function servicePrincipalPlan(
  root: RootRunway,
  members: Readonly<Record<string, ServiceRunway>>,
  environment: string,
): ServicePrincipalPlan {
  const resources = root.resources ?? {};
  const principals: PlannedServicePrincipal[] = Object.entries(resources)
    .filter(([, resource]) => resource.kind === ResourceKind.ServicePrincipal)
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([name, resource]) => ({
      resource: name,
      // The schema refuses a service principal without its key or id.
      key: resource.key ?? "",
      id: resource.id ?? "",
      ...(resource.scopeId === undefined ? {} : { scopeId: resource.scopeId }),
      account: serviceAccountNameOf(resource.key ?? "", environment),
      ...(resource.caller === undefined
        ? {}
        : { caller: callerOf(root, members, environment, name, resource.caller) }),
    }));
  const names = new Set(principals.map((principal) => principal.resource));
  const receivers: Record<string, readonly string[]> = {};
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
  for (const [member, runway] of Object.entries(members).sort(([left], [right]) =>
    left.localeCompare(right),
  )) {
    const accepted = (runway.uses ?? []).filter((used) => names.has(used));
    if (accepted.length > 0) receivers[member] = accepted;
  }
  return { environment, principals, receivers };
}
