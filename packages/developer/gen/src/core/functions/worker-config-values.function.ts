/**
 * Stackra file contract:
 * Purpose: `workerConfigValues`, the values Runway's `config` blocks give one config field in the environments that
 *          send a service to Workers (`ir.workers.environments`), in that order: what the Workers emitters read to
 *          decide which Workers-only driver a service selects (`database.driver: hyperdrive`, `locking.driver:
 *          durable_object`) and the binding names those drivers read.
 * Boundary: pure. `reference` is `<config key>.<field path>`; the config key is the longest prefix the environment's
 *           values hold (a key may itself contain dots, `actions.stores`), the rest is walked field by field. An
 *           environment that does not set the field gives nothing, so a schema default is never guessed here; the
 *           callers fall back to the same defaults the config schemas declare.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 2 and 5); ADR 0296 (Runway's values: the last layer).
 */
import type { MemberIR } from "#core/types/member-ir.type";

/** The value at `path` inside `value`, walking plain objects only. */
function walk(value: unknown, path: readonly string[]): unknown {
  let current = value;
  for (const field of path) {
    if (typeof current !== "object" || current === null || Array.isArray(current)) return undefined;
    current = (current as Readonly<Record<string, unknown>>)[field];
  }
  return current;
}

/**
 * The values of `reference` in the service's Workers environments; none without a Workers target.
 *
 * @param ir - the member read by discovery.
 * @param reference - `<config key>.<field path>` (`locking.durableObject.binding`).
 * @example
 * workerConfigValues(ir, "database.driver"); // ["hyperdrive", "hyperdrive"] for staging and production
 */
export function workerConfigValues(ir: MemberIR, reference: string): unknown[] {
  const parts = reference.split(".");
  const values: unknown[] = [];
  for (const environment of ir.workers?.environments ?? []) {
    const byKey = ir.runwayConfig?.[environment];
    if (byKey === undefined) continue;
    for (let split = parts.length - 1; split >= 1; split -= 1) {
      const key = parts.slice(0, split).join(".");
      if (!(key in byKey)) continue;
      const value = walk(byKey[key], parts.slice(split));
      if (value !== undefined) values.push(value);
      break;
    }
  }
  return values;
}
