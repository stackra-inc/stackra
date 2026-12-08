/**
 * Stackra file contract:
 * Purpose: `checkHostedServices(member, bundle, env?)`, the fail-closed check of `STACKRA_HOSTED_SERVICES` every server member
 *          runs before it boots (STA-3273, round 6). The engine bundles every member of a host app into each image,
 *          so a list that names a member the image does not bundle (a typo, or an engine service name where the member
 *          key belongs: an adopted name such as `orders` for member `shop`) would leave the process hosting nothing,
 *          healthy but empty. And on a self-hosted image (`STACKRA_HOSTING=compose`), an unset list would host every
 *          bundled member on one process-wide database connection. So the process refuses to start:
 *          - when the list names any name that is not a bundled member key, naming the bundle's members;
 *          - when the list is unset or empty on a self-hosted image that bundles more than one member;
 *          - when the member's own key is not in its bundle (gen and the wiring disagree on the key, so Runway's
 *            list, which uses the bundle's keys, could never host it).
 *          A managed cloud and `stackra dev` set neither variable, so every member is hosted there, as before.
 * Boundary: reads the two variables once per call and throws; it changes nothing. `bundle` is the member keys gen
 *           writes into each server entry (every member of the host app); without it (an entry an older gen wrote) a
 *           list is not checked against it, and an unset list on a self-hosted image is refused, since one member
 *           cannot be proven.
 * Runtime: node
 * Governing contract: ADR 0091 (amendment of 2026-12-05); STA-3273 (review R4-H1 and R4-M1).
 */
import { ConfigInvalidError } from "@stackra/config";

import { HOSTED_SERVICES } from "#server/constants/hosted-services.constant";
import { hostedServicesOf } from "#server/functions/hosted-services-of.function";

/**
 * Refuses a hosted-services list this image cannot honour.
 *
 * @param member - the member key of the entry that runs the check (`wiring.member`).
 * @param bundle - the member keys the image bundles (gen's `bundle` in the server entry); undefined when unknown.
 * @param env - the environment to read; the process environment when absent.
 * @throws ConfigInvalidError naming `STACKRA_HOSTED_SERVICES`, the unknown names and the bundle's members.
 * @example
 * checkHostedServices("digest", ["digest", "example"], { STACKRA_HOSTED_SERVICES: "orders" });
 * // throws: STACKRA_HOSTED_SERVICES names orders, which this image does not bundle; its members: digest, example
 */
export function checkHostedServices(
  member: string,
  bundle: readonly string[] | undefined,
  // oxlint-disable-next-line stackra/no-raw-env -- a deploy-time switch read before any container exists
  env: Readonly<Record<string, string | undefined>> = process.env,
): void {
  if (bundle !== undefined && !bundle.includes(member))
    throw new ConfigInvalidError("env", [
      {
        path: HOSTED_SERVICES.variable,
        message: `cannot name this member: its key ${member} is not among the members its image bundles (${bundle.join(", ")}); run stackra gen again`,
      },
    ]);
  const list = hostedServicesOf(env);
  const members =
    bundle === undefined ? "unknown (regenerate with stackra gen)" : bundle.join(", ");
  const unknown = bundle === undefined ? [] : list.filter((name) => !bundle.includes(name));
  if (unknown.length > 0)
    throw new ConfigInvalidError("env", [
      {
        path: HOSTED_SERVICES.variable,
        message: `names ${unknown.join(", ")}, which this image does not bundle; its members: ${members}. Use member keys, not engine service names`,
      },
    ]);
  const selfHosted = env[HOSTED_SERVICES.hostingVariable] === HOSTED_SERVICES.selfHosted;
  if (list.length === 0 && selfHosted && (bundle === undefined || bundle.length > 1))
    throw new ConfigInvalidError("env", [
      {
        path: HOSTED_SERVICES.variable,
        message: `is unset on a self-hosted image that bundles several members (${members}), so this process would host them all on one database connection: set it to the member keys this container runs`,
      },
    ]);
}
