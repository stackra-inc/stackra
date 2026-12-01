/**
 * Stackra file contract:
 * Purpose: `runwaySelects`, whether runway sets one config field of a service to one value in at least one
 *          environment (`config.cache.driver: encore`): how gen learns which runtime drivers a service runs, so it
 *          declares an Encore resource only for a service that uses it.
 * Boundary: pure; reads `ir.runwayConfig` (ADR 0296), never the service's source. False for a member that is not a
 *           service and for an IR without runway values.
 * Runtime: isomorphic
 * Governing contract: ADR 0296 (runway's config layer); ADR 0294 (decision 19: drivers are configuration); STA-2935.
 */
import type { MemberIR } from "#core/types/member-ir.type";

/**
 * Whether runway sets `field` of the config `key` to `value` for the service in any environment.
 *
 * @param ir - the member read by discovery.
 * @param key - the config key, as `configKey` derives it (`cache`, `config.secrets`).
 * @param field - the field (`driver`, `store`).
 * @param value - the value looked for (`encore`).
 * @example
 * runwaySelects(ir, "cache", "driver", "encore"); // true for runway `environments.production.config.cache.driver: encore`
 */
export function runwaySelects(ir: MemberIR, key: string, field: string, value: string): boolean {
  if (ir.layout !== "service") return false;
  return Object.values(ir.runwayConfig ?? {}).some(
    (environment) => environment[key]?.[field] === value,
  );
}
