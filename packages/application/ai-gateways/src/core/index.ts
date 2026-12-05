/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `.` entry of @stackra/ai-gateways: the provider-terms check (`checkProviderTerms`,
 *          `routesWithinTerms`), the per-provider circuit breaker (`createCircuitBreaker`) and the fallback chain
 *          (`createFallbackProvider`), the shared model helpers, and the package configuration, until `stackra gen`
 *          writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. No provider is named here: the gateways are `./mock`,
 *           `./cloudflare` and `./remote-step`.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision; ADR 0538 (decisions 29 and 30).
 */
export { checkProviderTerms } from "#core/functions/check-provider-terms.function";
export { createCircuitBreaker } from "#core/functions/create-circuit-breaker.function";
export { createFallbackProvider } from "#core/functions/create-fallback-provider.function";
export { estimateTokens } from "#core/functions/estimate-tokens.function";
export { gatewayFailure } from "#core/functions/gateway-failure.function";
export { isProviderFault } from "#core/functions/is-provider-fault.function";
export { generatedText } from "#core/functions/generated-text.function";
export { plainMessages } from "#core/functions/plain-messages.function";
export { routesWithinTerms } from "#core/functions/routes-within-terms.function";
export { streamOfResult } from "#core/functions/stream-of-result.function";
export { termsFactsOf } from "#core/functions/terms-facts-of.function";
export { termsKeysOf } from "#core/functions/terms-key-of.function";
export { termsRequestOf } from "#core/functions/terms-request-of.function";
export { watchedStream } from "#core/functions/watched-stream.function";
export { withTermsFacts } from "#core/functions/with-terms-facts.function";
export { createTermsAgentModels } from "#core/functions/create-terms-agent-models.function";
export type { BreakerState } from "#core/types/breaker-state.type";
export type { CircuitBreaker } from "#core/types/circuit-breaker.type";
export type { CircuitBreakerOptions } from "#core/types/circuit-breaker-options.type";
export type { FallbackOptions } from "#core/types/fallback-options.type";
export type { PlainMessage } from "#core/types/plain-message.type";
export type { ProviderTerms } from "#core/types/provider-terms.type";
export type { TermsFacts } from "#core/types/terms-facts.type";
export type { TermsFactsInput } from "#core/types/terms-facts-input.type";
export type { TermsAgentModelsOptions } from "#core/types/terms-agent-models-options.type";
export type { TermsRequest } from "#core/types/terms-request.type";
export type { TermsVerdict } from "#core/types/terms-verdict.type";
export type { V4CallOptions } from "#core/types/v4-call-options.type";
export type { V4GenerateResult } from "#core/types/v4-generate-result.type";
export type { V4Model } from "#core/types/v4-model.type";
export type { V4StreamPart } from "#core/types/v4-stream-part.type";
export type { V4StreamResult } from "#core/types/v4-stream-result.type";
