/**
 * Stackra file contract:
 * Purpose: `EgressRefusalReason`, why the egress guard refused an outbound request: the URL cannot be read, its
 *          scheme, credentials or port are not allowed, its host or a resolved address is on the platform floor, the
 *          name does not resolve, the policy denies or does not allow the host, or a redirect chain ran too long.
 * Boundary: an enum (`Enum.of`), snake_case codes (ADR 0231). A reason names no URL, path, query or header, so it is
 *           safe to log and to show to the tenant who registered the URL.
 * Runtime: isomorphic
 * Governing contract: ADR 0546 (decision 1); ADR 0543 (decision 4: the floor).
 */
import { Enum } from "@stackra/contracts";

/**
 * Why an outbound request was refused.
 *
 * @example
 * if (refused.reason === EgressRefusalReason.FloorAddress) explainPrivateAddress();
 */
export const EgressRefusalReason = Enum.of({
  /** The URL is not an absolute URL. */
  Url: "url",
  /** The scheme is not one the policy allows (https only by default). */
  Scheme: "scheme",
  /** The URL carries a user name or a password. */
  Credentials: "credentials",
  /** The URL names a port and the policy allows the scheme's default port only. */
  Port: "port",
  /** The host is on the floor by its text: a private or metadata IP literal, a local name, a single label. */
  FloorHost: "floor_host",
  /** The name resolved to at least one floor address (DNS rebinding included). */
  FloorAddress: "floor_address",
  /** The name did not resolve, so nothing could be checked. */
  Unresolved: "unresolved",
  /** The host is on the policy's deny-list. */
  Denied: "denied",
  /** The policy lists the hosts it allows and this one is not among them. */
  NotAllowed: "not_allowed",
  /** The redirects went past the policy's limit. */
  TooManyRedirects: "too_many_redirects",
});

/** One of the reasons above. */
export type EgressRefusalReason = Enum.Value<typeof EgressRefusalReason>;
