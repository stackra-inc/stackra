/**
 * Stackra file contract:
 * Purpose: `aiEgressPolicy(policy)`, the egress bound of the AI readers (the page reader and the remote tool source) as
 *          an `EgressPolicy` of `@stackra/egress`: https on the default port, the policy's allow- and deny-lists, and
 *          the platform floor the guard always applies.
 * Boundary: pure; the lists come from settings, never from the URL being read.
 * Runtime: isomorphic
 * Governing contract: ADR 0546 (decision 6); ADR 0450 (decision 3).
 */
import type { EgressPolicy } from "@stackra/egress";

/**
 * The `EgressPolicy` of an AI reader's bound.
 *
 * @example
 * egressFetch(url, { egress: aiEgressPolicy(settings.pageReader) });
 */
export function aiEgressPolicy(policy: {
  readonly allowHosts?: readonly string[];
  readonly denyHosts?: readonly string[];
}): EgressPolicy {
  return {
    schemes: ["https:"],
    defaultPortOnly: true,
    ...(policy.allowHosts === undefined ? {} : { allowHosts: policy.allowHosts }),
    ...(policy.denyHosts === undefined ? {} : { denyHosts: policy.denyHosts }),
  };
}
