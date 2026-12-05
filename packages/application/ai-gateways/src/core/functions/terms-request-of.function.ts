/**
 * Stackra file contract:
 * Purpose: `termsRequestOf(call, region)`, a call's terms request: the server's facts (`providerOptions.stackra_server`,
 *          set by `withTermsFacts`), made stricter, never looser, by any call-level `providerOptions.stackra` (a minor
 *          stays a minor, required zero retention stays required, a call-level class must equal the server's). With
 *          no server facts every fact is at its strictest: a minor, zero retention, an unknown class every provider
 *          refuses.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 27 and 29).
 */
import type { TermsRequest } from "#core/types/terms-request.type";
import type { V4CallOptions } from "#core/types/v4-call-options.type";

/** The facts object under `key`, or `{}`. */
const factsAt = (call: V4CallOptions, key: string): Record<string, unknown> => {
  const found = call.providerOptions?.[key];
  return typeof found === "object" && found !== null ? (found as Record<string, unknown>) : {};
};

/**
 * The call's terms request.
 *
 * @example
 * createFallbackProvider({ ..., termsOf: termsRequestOf });
 */
export function termsRequestOf(call: V4CallOptions, region: string): TermsRequest {
  const server = factsAt(call, "stackra_server");
  const local = factsAt(call, "stackra");
  const serverClass = typeof server["dataClass"] === "string" ? server["dataClass"] : undefined;
  const localClass = local["dataClass"];
  return {
    region,
    // A call may narrow the class only to the same class; a different one is unknown.
    dataClass: localClass === undefined || localClass === serverClass ? serverClass : undefined,
    minor: server["minor"] !== false || local["minor"] === true,
    zeroRetention: server["zeroRetention"] !== false || local["zeroRetention"] === true,
  };
}
