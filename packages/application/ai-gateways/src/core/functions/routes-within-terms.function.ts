/**
 * Stackra file contract:
 * Purpose: `routesWithinTerms(routes, terms, request)`, the route rows whose provider's terms fit the call, so
 *          `routeModel` never chooses a provider the request may not reach; a provider with no recorded terms is left
 *          out (fail closed).
 * Boundary: pure; narrows `@stackra/ai`'s `ModelRoute` rows before routing, adding no routing rule of its own.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29: `routeModel` and `resolveModel` choose; gateways only narrow).
 */
import type { ModelRoute } from "@stackra/ai";

import { termsKeysOf } from "#core/functions/terms-key-of.function";
import { checkProviderTerms } from "#core/functions/check-provider-terms.function";
import type { ProviderTerms } from "#core/types/provider-terms.type";
import type { TermsRequest } from "#core/types/terms-request.type";

/**
 * The routes the call may take.
 *
 * @example
 * const choice = routeModel({ ...request, routes: routesWithinTerms(routes, terms, termsRequest) });
 */
export function routesWithinTerms(
  routes: readonly ModelRoute[],
  terms: readonly ProviderTerms[],
  request: TermsRequest,
): ModelRoute[] {
  const byProvider = new Map(terms.map((each) => [each.provider, each]));
  return routes.filter((route) => {
    const found = termsKeysOf(route.provider, route.model)
      .map((key) => byProvider.get(key))
      .find((each) => each !== undefined);
    return found !== undefined && checkProviderTerms(found, request).ok;
  });
}
