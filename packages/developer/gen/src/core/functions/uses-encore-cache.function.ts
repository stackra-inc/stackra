/**
 * Stackra file contract:
 * Purpose: `usesEncoreCache`, whether a service runs the `encore` `Cache` driver somewhere: runway selects
 *          `config.cache.driver: encore` for at least one environment. Only then does gen declare the Encore cache
 *          cluster and its keyspaces (`emitEncoreCache`), so a service that caches in memory, on Valkey or in Postgres
 *          never provisions a Redis cluster it does not use.
 * Boundary: pure; reads `ir.runwayConfig` through `runwaySelects`.
 * Runtime: isomorphic
 * Governing contract: ADR 0150 (decision 1: the cache driver is configuration); ADR 0296 (runway's config layer);
 *                     STA-2935.
 */
import { runwaySelects } from "#core/functions/runway-selects.function";
import type { MemberIR } from "#core/types/member-ir.type";

/**
 * Whether runway selects the `encore` cache driver for the service in any environment.
 *
 * @example
 * usesEncoreCache(ir); // true for runway.yaml `environments.production.config.cache.driver: encore`
 */
export function usesEncoreCache(ir: MemberIR): boolean {
  return runwaySelects(ir, "cache", "driver", "encore");
}
