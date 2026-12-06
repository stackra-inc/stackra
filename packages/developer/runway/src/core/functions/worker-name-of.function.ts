/**
 * Stackra file contract:
 * Purpose: `workerNameOf(template, member, environment)`, the Worker name a generated service member deploys under in
 *          one environment: the `service.name` template with `{member}` and `{environment}` replaced
 *          (`{member}-{environment}` by default: `example-staging`, `example-production`).
 * Boundary: pure. Refuses a name Cloudflare would refuse (over 63 characters, or not lower-case letters, digits and
 *           inner dashes) with a `RunwayInvalidError` naming the setting, before any command runs.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 2).
 */
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";

/** A Worker script name Cloudflare accepts. */
const WORKER_NAME = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

/**
 * The Worker name of `member` in `environment`.
 *
 * @param template - the member's `service.name` (`{member}-{environment}` by default).
 * @param member - the runway member key (`example`).
 * @param environment - the deploy's environment (`staging`).
 * @throws RunwayInvalidError when the rendered name is not a valid Worker name.
 * @example
 * workerNameOf("{member}-{environment}", "example", "staging"); // "example-staging"
 */
export function workerNameOf(template: string, member: string, environment: string): string {
  const name = template.replaceAll("{member}", member).replaceAll("{environment}", environment);
  if (!WORKER_NAME.test(name))
    throw new RunwayInvalidError("runway.yaml", [
      {
        path: `targets.cloudflare-workers.members.${member}.service.name`,
        message: `"${name}" is not a Worker name: use at most 63 lower-case letters, digits and inner dashes`,
      },
    ]);
  return name;
}
