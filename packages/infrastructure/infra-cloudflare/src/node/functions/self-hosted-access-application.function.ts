/**
 * Stackra file contract:
 * Purpose: `selfHostedAccessApplication(args)`, the one shape of a Cloudflare Access self-hosted application this
 *          package declares: public destinations over the given URIs (the first is the application's domain), sign-in
 *          only through the referenced identity provider with an automatic redirect, the stack's session duration and
 *          the given policies in order. `accessGate` and `workerAccess` both build their applications with it, so the
 *          two gates cannot drift apart.
 * Boundary: declares one Pulumi resource only; the policies, the identity provider and the names are the caller's.
 * Runtime: node
 * Governing contract: ADR 0290 (decisions 2 and 6); ADR 0519 (decision 4).
 */
import * as cloudflare from "@pulumi/cloudflare";

/**
 * A self-hosted Access application over `uris`.
 *
 * @param args - the Pulumi resource name, the account id, the display name, the URIs it guards (at least one), the
 *               identity provider id, the session duration and the policies with their precedence.
 * @example
 * selfHostedAccessApplication({ resourceName: "access-dev", accountId, name: "figentra dev", uris: ["*.dev.example"], identityProviderId, sessionDuration: "24h", policies: [{ id: policy.id, precedence: 1 }] });
 */
export function selfHostedAccessApplication(args: {
  readonly resourceName: string;
  readonly accountId: string;
  readonly name: string;
  readonly uris: readonly string[];
  readonly identityProviderId: string;
  readonly sessionDuration: string;
  readonly policies: cloudflare.types.input.ZeroTrustAccessApplicationPolicy[];
}): cloudflare.ZeroTrustAccessApplication {
  return new cloudflare.ZeroTrustAccessApplication(args.resourceName, {
    accountId: args.accountId,
    name: args.name,
    type: "self_hosted",
    domain: args.uris[0],
    destinations: args.uris.map((uri) => ({ type: "public", uri })),
    allowedIdps: [args.identityProviderId],
    autoRedirectToIdentity: true,
    sessionDuration: args.sessionDuration,
    policies: args.policies,
  });
}
