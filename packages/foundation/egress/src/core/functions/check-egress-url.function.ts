/**
 * Stackra file contract:
 * Purpose: `checkEgressUrl(url, policy)`, the part of the egress check that reads the URL's text only: it must parse,
 *          use an allowed scheme, carry no credentials, name no port when the policy allows the default port only, and
 *          its host must not be denied, on the floor by its text (`isFloorHost`), or a single label (which a resolver
 *          completes with its search domain, an internal name), and must be allowed when the policy lists hosts.
 * Boundary: pure and synchronous, so a registration form can answer at once; `assertEgress` runs it first and then
 *           checks the resolved addresses, which this cannot see. A trusted host (`policy.trustedHosts`, declared by
 *           the platform) skips the floor and the allow-list, never the deny-list or the scheme.
 * Runtime: isomorphic
 * Governing contract: ADR 0546 (decision 1); ADR 0543 (decision 4: the floor).
 */
import { EgressRefusalReason } from "#core/enums/egress-refusal-reason.enum";
import { hostOf } from "#core/functions/host-of.function";
import { isFloorHost } from "#core/functions/is-floor-host.function";
import { matchesHost } from "#core/functions/matches-host.function";
import type { EgressPolicy } from "#core/types/egress-policy.type";

/** A dotted IPv4 literal or a bracketed or bare IPv6 literal. */
const IP_LITERAL = /^(?:\d{1,3}(?:\.\d{1,3}){3}|\[?[0-9a-f:.]*:[0-9a-f:.]*\]?)$/i;

/**
 * `undefined` when `url`'s text is within `policy`, else the host and the reason it is refused.
 *
 * @example
 * checkEgressUrl("https://hooks.acme.example/in", {}); // undefined
 * checkEgressUrl("https://169.254.169.254/latest", {}); // { host: "169.254.169.254", reason: "floor_host" }
 */
export function checkEgressUrl(
  url: string | URL,
  policy: EgressPolicy = {},
): { readonly host: string; readonly reason: EgressRefusalReason } | undefined {
  if (typeof url === "string" && !URL.canParse(url))
    return { host: "", reason: EgressRefusalReason.Url };
  const parsed = typeof url === "string" ? new URL(url) : url;
  const host = hostOf(parsed);
  const refuse = (reason: EgressRefusalReason) => ({ host, reason });
  if (!(policy.schemes ?? ["https:"]).includes(parsed.protocol as "https:"))
    return refuse(EgressRefusalReason.Scheme);
  if (parsed.username !== "" || parsed.password !== "")
    return refuse(EgressRefusalReason.Credentials);
  if (policy.defaultPortOnly === true && parsed.port !== "")
    return refuse(EgressRefusalReason.Port);
  if (host === "") return refuse(EgressRefusalReason.Url);
  if ((policy.denyHosts ?? []).some((entry) => matchesHost(host, entry)))
    return refuse(EgressRefusalReason.Denied);
  if ((policy.trustedHosts ?? []).some((entry) => matchesHost(host, entry))) return undefined;
  if (isFloorHost(host, policy.floorHosts ?? [])) return refuse(EgressRefusalReason.FloorHost);
  if (!IP_LITERAL.test(host) && !host.includes(".")) return refuse(EgressRefusalReason.FloorHost);
  if (
    policy.allowHosts !== undefined &&
    !policy.allowHosts.some((entry) => matchesHost(host, entry))
  )
    return refuse(EgressRefusalReason.NotAllowed);
  return undefined;
}
