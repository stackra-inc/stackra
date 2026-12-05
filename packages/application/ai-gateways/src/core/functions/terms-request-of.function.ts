/**
 * Stackra file contract:
 * Purpose: `termsRequestOf(call, region)`, a call's terms request from the facts the host put in
 *          `providerOptions.stackra` (`dataClass`, `minor`, `zeroRetention`), each missing or malformed fact taken at
 *          its strictest: a minor, zero retention required, and an unknown data class (which every provider refuses).
 * Boundary: pure; reads facts the host set from its own records, never from the model.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 27 and 29).
 */
import type { TermsRequest } from "#core/types/terms-request.type";
import type { V4CallOptions } from "#core/types/v4-call-options.type";

/**
 * The call's terms request.
 *
 * @example
 * termsRequestOf({ prompt, providerOptions: { stackra: { dataClass: "general", minor: false, zeroRetention: true } } }, "eu");
 */
export function termsRequestOf(call: V4CallOptions, region: string): TermsRequest {
  const facts = (call.providerOptions?.["stackra"] ?? {}) as Record<string, unknown>;
  return {
    region,
    dataClass: typeof facts["dataClass"] === "string" ? facts["dataClass"] : undefined,
    minor: facts["minor"] !== false,
    zeroRetention: facts["zeroRetention"] !== false,
  };
}
