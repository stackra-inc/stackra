/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./mock` entry of @stackra/ai-gateways, the scripted gateway (`createMockGateway`)
 *          for tests, evals and demos, until `stackra gen` writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing; no network.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 15); ADR 0538 (decisions 29 and 39).
 */
export { createMockGateway } from "#mock/functions/create-mock-gateway.function";
export type { MockGatewayOptions } from "#mock/types/mock-gateway-options.type";
