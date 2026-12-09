/**
 * Stackra file contract:
 * Purpose: `passesEgress(url, policy)`, the whole egress guard check of one URL under an AI reader's bound
 *          (`aiEgressPolicy`): the host resolved and every address checked, so a public name that resolves to a private or metadata address (DNS
 *          rebinding) is refused.
 * Boundary: `passesEgress` answers false for an `EgressRefusedError` and lets any other error through. Its DNS
 *           lookup runs through the process's egress runtime (a fake in tests).
 * Runtime: isomorphic
 * Governing contract: ADR 0546 (decision 6); ADR 0450 (decision 3).
 */
import { assertEgress, EgressRefusedError } from "@stackra/egress";
import { isRefusal } from "@stackra/errors";

import { aiEgressPolicy } from "#core/functions/ai-egress-policy.function";

/**
 * Whether `url` passes the egress guard under `policy`, its resolved addresses included.
 *
 * @example
 * if (!(await passesEgress(server.url, policy))) return { ok: false, refusal: "egress_refused" };
 */
export async function passesEgress(
  url: string,
  policy: { readonly allowHosts?: readonly string[]; readonly denyHosts?: readonly string[] },
): Promise<boolean> {
  try {
    await assertEgress(url, aiEgressPolicy(policy));
    return true;
  } catch (error) {
    if (isRefusal(error, EgressRefusedError)) return false;
    throw error;
  }
}
