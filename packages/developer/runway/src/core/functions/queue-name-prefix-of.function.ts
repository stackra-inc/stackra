/**
 * Stackra file contract:
 * Purpose: `queueNamePrefixOf(template, environment, member)`, the prefix every Cloudflare Queue name of a generated
 *          Workers service carries in one environment: the `service.queues.namePrefix` template with `{environment}`
 *          replaced (`{environment}-` by default: `staging-billing-queue-default`). Queues are account-wide and take
 *          one consumer Worker each, while the `service` block is one per member, not per environment: without the
 *          environment in the name, staging and production would bind the same queues, and a staging deploy would
 *          take production's consumer (or a staging producer would feed production). gen already scopes each name to
 *          the service that owns it (a job queue to its service, an event to its publisher), so the prefix carries the
 *          environment only and a publisher and its subscriber still name one queue alike.
 * Boundary: pure. Refuses, with a `RunwayInvalidError` naming the setting, a template that needs the environment when
 *           none is given, and a rendered prefix Cloudflare would refuse (an environment key with `_`: queue names take
 *           lower-case letters, digits and dashes). The deploy (`renderWorkerBindings`), the local build config
 *           (`renderWorkerBuildConfig`) and infra-cloudflare's `workerServiceResources` all read the names through it,
 *           so the three never disagree.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 2 and 4: one Worker and one set of queues per environment).
 */
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";

/** The placeholder replaced by the deploy's environment. */
const ENVIRONMENT = "{environment}";

/** A rendered prefix Cloudflare Queues accepts: empty, or lower-case letters, digits and dashes ending in a dash. */
const PREFIX = /^(?:[a-z0-9][a-z0-9-]*-)?$/;

/**
 * The queue name prefix of `template` in `environment`.
 *
 * @param template - the member's `service.queues.namePrefix` (`{environment}-` by default).
 * @param environment - the deploy's environment (`staging`); `undefined` only where the template names none.
 * @param member - the runway member key, for the refusal's path.
 * @throws RunwayInvalidError when the template needs an environment and none is given, or the result is not a valid
 *         queue name prefix.
 * @example
 * queueNamePrefixOf("{environment}-", "staging", "example"); // "staging-"
 * queueNamePrefixOf("acme-", undefined, "example"); // "acme-"
 */
export function queueNamePrefixOf(
  template: string,
  environment: string | undefined,
  member: string,
): string {
  const path = `targets.cloudflare-workers.members.${member}.service.queues.namePrefix`;
  if (template.includes(ENVIRONMENT) && (environment === undefined || environment === ""))
    throw new RunwayInvalidError("runway.yaml", [
      {
        path,
        message: `"${template}" names {environment}: render the queue names for one environment`,
      },
    ]);
  const prefix = template.replaceAll(ENVIRONMENT, environment ?? "");
  if (!PREFIX.test(prefix))
    throw new RunwayInvalidError("runway.yaml", [
      {
        path,
        message: `"${prefix}" is not a queue name prefix: use lower-case letters, digits and dashes, ending in a dash`,
      },
    ]);
  return prefix;
}
