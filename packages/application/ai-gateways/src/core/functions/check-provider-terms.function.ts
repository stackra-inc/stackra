/**
 * Stackra file contract:
 * Purpose: `checkProviderTerms(terms, request)`, the provider-terms check: a provider takes a call only when it serves
 *          the call's region, keeps nothing when zero retention is required, accepts minors' data for a minor, and
 *          accepts the call's data class; otherwise the first broken term's code.
 * Boundary: pure. Fails closed: a request with no data class, or terms that do not list the class, refuse; a
 *           provider with no recorded terms is never checked as fit (the caller drops it).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 27, 29 and 34); ADR 0360 (decision 15).
 */
import type { ProviderTerms } from "#core/types/provider-terms.type";
import type { TermsRequest } from "#core/types/terms-request.type";
import type { TermsVerdict } from "#core/types/terms-verdict.type";

/**
 * Whether `terms` fit `request`.
 *
 * @example
 * checkProviderTerms(terms, { region: "eu", zeroRetention: true, minor: false }); // { ok: true }
 */
export function checkProviderTerms(terms: ProviderTerms, request: TermsRequest): TermsVerdict {
  if (!terms.regions.includes(request.region)) return { ok: false, code: "region_not_served" };
  if (request.zeroRetention && !terms.zeroRetention)
    return { ok: false, code: "retention_not_zero" };
  if (request.minor && !terms.minors) return { ok: false, code: "minors_not_allowed" };
  // Fail closed on either side: an unknown class, or terms that do not list it, refuse.
  if (request.dataClass === undefined || !terms.dataClasses.includes(request.dataClass))
    return { ok: false, code: "data_class_not_allowed" };
  return { ok: true };
}
