/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./cloudflare` entry of @stackra/ai-gateways, the Cloudflare AI Gateway as a
 *          `ModelProviderDriver` over `fetch` with micro-cent metering (`createCloudflareGateway`, `costMicroCents`),
 *          until `stackra gen` writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing; no Cloudflare SDK.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 15); ADR 0538 (decisions 29 and 30).
 */
export { costMicroCents } from "#cloudflare/functions/cost-micro-cents.function";
export { createCloudflareGateway } from "#cloudflare/functions/create-cloudflare-gateway.function";
export { finishReasonOf } from "#cloudflare/functions/finish-reason-of.function";
export type { CloudflareGatewayOptions } from "#cloudflare/types/cloudflare-gateway-options.type";
export type { GatewayUsage } from "#cloudflare/types/gateway-usage.type";
export type { ModelPrice } from "#cloudflare/types/model-price.type";
