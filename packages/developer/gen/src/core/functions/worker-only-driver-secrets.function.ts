/**
 * Stackra file contract:
 * Purpose: `workerOnlyDriverSecrets`, the secret names a service's Workers environments make its Workers-only drivers
 *          read (`WORKER_PORT_GAPS`, a row with `workers.secret`: the `secret` KeyProvider's root key,
 *          `STACKRA_TENANT_ROOT_KEYS` unless the config renames it; ADR 0188 amendment of 2026-12-08), so the Workers
 *          facts list them beside the `@Secret` names and Runway binds them from the Secrets Store.
 * Boundary: pure. Reads the declared packages' driver tables (the port's selecting config key) and the Workers
 *           environments' Runway config values; an environment that selects another driver adds nothing. Names only,
 *           never a value.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 2: the facts); ADR 0188 (amendment of 2026-12-08); ADR 0173 (secrets by name).
 */
import { WORKER_PORT_GAPS } from "#core/constants/worker-port-gaps.constant";
import { workerConfigValues } from "#core/functions/worker-config-values.function";
import type { MemberIR } from "#core/types/member-ir.type";

/**
 * The secrets the Workers-only drivers selected in `ir`'s Workers environments read, sorted, each once.
 *
 * @param ir - the member read by discovery, with its Workers target and Runway config.
 * @example
 * workerOnlyDriverSecrets(ir); // ["STACKRA_TENANT_ROOT_KEYS"] when an environment selects the secret KeyProvider
 */
export function workerOnlyDriverSecrets(ir: MemberIR): string[] {
  const workers = ir.workers;
  if (workers === undefined) return [];
  const names = new Set<string>();
  for (const { manifest } of ir.dependencies)
    for (const table of manifest.drivers ?? []) {
      const only = Object.hasOwn(WORKER_PORT_GAPS, table.port)
        ? WORKER_PORT_GAPS[table.port]?.workers
        : undefined;
      const select = table["selectedBy"];
      if (only?.secret === undefined || typeof select !== "string" || !select.startsWith("config:"))
        continue;
      const field = select.slice("config:".length);
      const config = field.slice(0, field.lastIndexOf("."));
      for (const environment of workers.environments) {
        const one = { ...ir, workers: { ...workers, environments: [environment] } };
        if (workerConfigValues(one, field)[0] !== only.driver) continue;
        const named = workerConfigValues(one, `${config}.${only.secret.field}`)[0];
        names.add(typeof named === "string" && named !== "" ? named : only.secret.fallback);
      }
    }
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts the array spread here; toSorted is ES2023 and the base lib is ES2022
  return [...names].sort();
}
