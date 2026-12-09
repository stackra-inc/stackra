/**
 * Stackra file contract:
 * Purpose: `assertEgress(url, policy, runtime)`, the whole egress check of one URL: its text (`checkEgressUrl`), then
 *          every address its host resolves to against the floor, so a public name that resolves to a private,
 *          loopback, link-local, metadata, carrier-grade NAT or unique-local address (DNS rebinding) is refused before
 *          anything is sent. Answers the URL and the checked addresses, the first of which the Node runtime connects to.
 * Boundary: an IP literal is checked as it is, without a lookup. A name that does not resolve, or resolves to nothing,
 *           is refused (`unresolved`): nothing is sent that could not be checked. A trusted host is resolved but not
 *           checked. Where the runtime has no resolver (a browser, Hermes) the addresses are empty and only the text
 *           was checked; the package README states that limit.
 * Runtime: isomorphic
 * Governing contract: ADR 0546 (decisions 1 and 2); ADR 0543 (decision 4: the floor).
 */
import { EgressRefusalReason } from "#core/enums/egress-refusal-reason.enum";
import { EgressRefusedError } from "#core/errors/egress-refused.error";
import { checkEgressUrl } from "#core/functions/check-egress-url.function";
import { hostOf } from "#core/functions/host-of.function";
import { egressRuntime } from "#core/functions/egress-runtime.function";
import { isFloorHost } from "#core/functions/is-floor-host.function";
import { matchesHost } from "#core/functions/matches-host.function";
import type { EgressAddress } from "#core/types/egress-address.type";
import type { EgressCheck } from "#core/types/egress-check.type";
import type { EgressPolicy } from "#core/types/egress-policy.type";
import type { EgressRuntime } from "#core/types/egress-runtime.type";

/** The family of an IP literal, or undefined for a name. */
function familyOf(host: string): 4 | 6 | undefined {
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) return 4;
  return host.includes(":") ? 6 : undefined;
}

/**
 * Checks `url` under `policy` and answers what to connect to.
 *
 * @throws EgressRefusedError with the host and the reason when the URL, its host or a resolved address is refused.
 * @example
 * const { addresses } = await assertEgress("https://hooks.acme.example/in", {});
 * await assertEgress("https://rebind.example/", {}); // throws egress_refused (floor_address) when it resolves to 10.0.0.1
 */
export async function assertEgress(
  url: string | URL,
  policy: EgressPolicy = {},
  runtime: EgressRuntime = egressRuntime(),
): Promise<EgressCheck> {
  const refused = checkEgressUrl(url, policy);
  if (refused !== undefined) throw EgressRefusedError.create(refused);
  const parsed = typeof url === "string" ? new URL(url) : url;
  const host = hostOf(parsed);
  const literal = familyOf(host);
  if (literal !== undefined)
    return { url: parsed, addresses: [{ address: host, family: literal }] };
  if (runtime.resolve === undefined) return { url: parsed, addresses: [] };
  let addresses: readonly EgressAddress[];
  try {
    addresses = await runtime.resolve(host);
  } catch (error) {
    throw EgressRefusedError.create(
      { host, reason: EgressRefusalReason.Unresolved },
      { cause: error },
    );
  }
  if (addresses.length === 0)
    throw EgressRefusedError.create({ host, reason: EgressRefusalReason.Unresolved });
  const trusted = (policy.trustedHosts ?? []).some((entry) => matchesHost(host, entry));
  if (!trusted && addresses.some(({ address }) => isFloorHost(address, [])))
    throw EgressRefusedError.create({ host, reason: EgressRefusalReason.FloorAddress });
  return { url: parsed, addresses };
}
