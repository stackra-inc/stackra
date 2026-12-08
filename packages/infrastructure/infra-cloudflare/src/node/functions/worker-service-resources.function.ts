/**
 * Stackra file contract:
 * Purpose: `workerServiceResources(args)`, the account resources one generated Stackra service on Cloudflare Workers
 *          needs in one environment (ADR 0542), declared from gen's facts and the member's `service` settings so
 *          nothing is listed twice: a Cloudflare Queue per queue the service produces to (with the settings'
 *          `namePrefix` rendered for the environment by Runway's `queueNamePrefixOf`, the names the deploy binds) and a
 *          dead letter queue per queue it consumes (`deadLetterSuffix`), the Hyperdrive
 *          configuration of its database (caching always disabled, so a cached read never crosses tenants; origin host,
 *          port, database and user from runway values, the password read
 *          by `ref:` from the stack config as a Pulumi secret, never a literal), and the names of the Secrets Store
 *          secrets the settings move there, for the owner to fill, each resolved for the environment by Runway's
 *          `secretsStoreNamesOf` (an `environments.<env>` override, then `{environment}` replaced, STA-3796), so the
 *          names listed are the names the deploy binds and a placeholder never reaches the owner unresolved.
 *          Its outputs are what the deploy job's variables
 *          hold: the Hyperdrive id goes into the env var `service.hyperdrive.id` names.
 * Boundary: declares Pulumi resources only; the owner runs `pulumi up` in the infra repository and agents never apply
 *           (ADR 0171). The Worker itself, its bindings, its Durable Object namespaces (created by wrangler's
 *           migrations), its queue consumers and Cron Triggers deploy from CI with wrangler (Runway's
 *           `CloudflareWorkersProviderDriver`). A Secrets Store and its values are not declared: the owner creates
 *           them, and only their names leave here.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 3, 4 and 8); ADR 0171 (decisions 6 and 7: names in git, values by ref); ADR
 *                     0173; STA-3796.
 */
import * as cloudflare from "@pulumi/cloudflare";
import * as pulumi from "@pulumi/pulumi";
import { queueNamePrefixOf, secretsStoreNamesOf } from "@stackra/runway";
import type { WorkerBuildFacts, WorkerServiceSettings } from "@stackra/runway";

import { resolveRef } from "#node/functions/resolve-ref.function";
import type { WorkerServiceOrigin } from "#node/types/worker-service-origin.type";
import type { WorkerServiceResources } from "#node/types/worker-service-resources.type";

/**
 * The resources of one generated service in one environment.
 *
 * @param args - the account id (a runway value), the environment, gen's facts, the member's parsed `service` block,
 *               the runway member key when it differs from the facts' member and, for a service with a database, its
 *               origin.
 * @throws Error when the service has a database and no origin, or the origin's password is not a `ref:`.
 * @throws RunwayInvalidError when a Secrets Store name does not resolve for `environment` (`secretsStoreNamesOf`).
 * @example
 * workerServiceResources({ accountId: "ref:cloudflare.accountId", environment: "staging", facts, service,
 *   origin: { host: "db.acme.internal", database: "acme", user: "stackra_app", password: "ref:database.staging.password" } });
 */
export function workerServiceResources(args: {
  readonly accountId: string;
  readonly environment: string;
  readonly facts: WorkerBuildFacts;
  readonly service: WorkerServiceSettings;
  readonly member?: string | undefined;
  readonly origin?: WorkerServiceOrigin | undefined;
}): WorkerServiceResources {
  const { environment, facts, service, origin } = args;
  const accountId = resolveRef(args.accountId, "providers.cloudflare.accountId");
  const { deadLetterSuffix } = service.queues;
  const label = `${facts.member}-${environment}`;
  // The same names the deploy binds in this environment (`{environment}-` by default), so the two never disagree.
  const namePrefix =
    facts.queues.length === 0
      ? ""
      : queueNamePrefixOf(service.queues.namePrefix, environment, args.member ?? facts.member);

  const queues: Record<string, cloudflare.Queue> = {};
  const deadLetterQueues: Record<string, cloudflare.Queue> = {};
  for (const queue of facts.queues) {
    const name = `${namePrefix}${queue.name}`;
    queues[name] = new cloudflare.Queue(`queue-${label}-${queue.name}`, {
      accountId,
      queueName: name,
    });
    if (queue.consume) {
      const dead = `${name}${deadLetterSuffix}`;
      deadLetterQueues[dead] = new cloudflare.Queue(`queue-${label}-${queue.name}-dead`, {
        accountId,
        queueName: dead,
      });
    }
  }

  let hyperdrive: cloudflare.HyperdriveConfig | undefined;
  if (facts.database !== undefined) {
    if (origin === undefined)
      throw new Error(
        `${facts.member} reads its database through Hyperdrive: give workerServiceResources its origin`,
      );
    if (!origin.password.startsWith("ref:"))
      throw new Error(
        `${facts.member}'s origin password must be a ref: into the stack config, never a literal (ADR 0173)`,
      );
    hyperdrive = new cloudflare.HyperdriveConfig(`hyperdrive-${label}`, {
      accountId,
      name: label,
      origin: {
        scheme: origin.scheme ?? "postgres",
        host: resolveRef(origin.host, `${label}.origin.host`),
        port: Number(resolveRef(origin.port ?? 5432, `${label}.origin.port`)),
        database: resolveRef(origin.database, `${label}.origin.database`),
        user: resolveRef(origin.user, `${label}.origin.user`),
        password: pulumi.secret(resolveRef(origin.password, `${label}.origin.password`)),
      },
      // Always off: Hyperdrive caches read results by query text and parameters, and row-level security filters on
      // the session's app.scope_id, which is neither; a cached answer could cross tenants (ADR 0542, data lane review).
      caching: { disabled: true },
    });
  }

  // This environment's store names, as the deploy binds them (STA-3796): never a `{environment}` template.
  const stored =
    service.secretsStore === undefined
      ? []
      : secretsStoreNamesOf(service.secretsStore, environment, args.member ?? facts.member);

  return {
    queues,
    deadLetterQueues,
    hyperdrive,
    storeSecrets: Object.fromEntries(stored.map(({ binding, name }) => [binding, name])),
  };
}
