/**
 * Stackra file contract:
 * Purpose: `workerOnlyDriverRefusals`, gen's checks of a port that runs on Cloudflare Workers on one named driver only
 *          (`WORKER_PORT_GAPS`, a row with `workers`: `KeyProvider` on `secret`, ADR 0188 amendment of 2026-12-08), in a
 *          service sent to Workers: every Workers environment's Runway config selects that driver, or the config's
 *          default (one the Worker cannot load) would run (`worker_driver_not_loadable`, reason `unset`), and none
 *          selects another driver the Worker loads but must not take, such as a per-isolate `memory` store (reason
 *          `other`); and, where
 *          the driver reads a secret by name (`rootKeysSecret`, `STACKRA_TENANT_ROOT_KEYS` by default), every such
 *          environment puts that secret in the Secrets Store, or the Worker would boot with no root key
 *          (`worker_secret_not_in_store`).
 * Boundary: pure. Reads the member's Workers environments, their Runway config values (`workerConfigValues`, one
 *           environment at a time) and the Secrets Store refs of its Workers settings; reads no value of a secret. A
 *           port with no `workers` row, or one not chosen by config, gets no finding here: the other Workers refusals of
 *           `emitWiring` cover it. An environment that selects another driver a Worker cannot load is refused there
 *           too (`configured`), so it is skipped here.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 5: fail loudly, at gen time); ADR 0188 (amendment of 2026-12-08); STA-3671.
 */
import { WORKER_PORT_GAPS } from "#core/constants/worker-port-gaps.constant";
import { workerConfigValues } from "#core/functions/worker-config-values.function";
import { workerDriverRefusal } from "#core/functions/worker-driver-refusal.function";
import type { GenError } from "#core/types/gen-error.type";
import type { MemberIR } from "#core/types/member-ir.type";
import type { RefusedWorkerDriver } from "#core/types/refused-worker-driver.type";

/**
 * The findings of one port of a service's Workers wiring.
 *
 * @param ir - the member read by discovery, with its Workers target and Runway config.
 * @param port - the port class name (`KeyProvider`).
 * @param key - the port key (`contracts.KeyProvider`).
 * @param select - the port's selector (`config:tenancy.tenant_keys.driver`), when it has one.
 * @param lost - the engine's drivers of the port a Worker cannot load.
 * @example
 * workerOnlyDriverRefusals(ir, "KeyProvider", "contracts.KeyProvider", "config:tenancy.tenant_keys.driver", lost);
 * // [] when every Workers environment selects `secret` and holds STACKRA_TENANT_ROOT_KEYS in the Secrets Store
 */
export function workerOnlyDriverRefusals(
  ir: MemberIR,
  port: string,
  key: string,
  select: string | undefined,
  lost: readonly RefusedWorkerDriver[],
): GenError[] {
  const only = Object.hasOwn(WORKER_PORT_GAPS, port) ? WORKER_PORT_GAPS[port]?.workers : undefined;
  const workers = ir.workers;
  if (only === undefined || workers === undefined || select?.startsWith("config:") !== true)
    return [];
  const field = select.slice("config:".length);
  // `tenancy.tenant_keys.driver` → `tenancy.tenant_keys`: the config the secret's field sits beside
  const config = field.slice(0, field.lastIndexOf("."));
  /** The value `reference` takes in one environment, or undefined when it does not set it. */
  const valueIn = (environment: string, reference: string): unknown =>
    workerConfigValues(
      { ...ir, workers: { ...workers, environments: [environment] } },
      reference,
    )[0];
  const unset = workers.environments.filter(
    (environment) => valueIn(environment, field) === undefined,
  );
  const findings: GenError[] = [];
  if (unset.length > 0)
    findings.push(
      workerDriverRefusal({
        port,
        key,
        reason: "unset",
        drivers: lost,
        unset: { field, environments: unset },
      }),
    );
  // another driver the Worker loads but must not take (a per-isolate `memory` store); one it cannot load is
  // emitWiring's `configured` refusal
  const others = new Map<string, string[]>();
  for (const environment of workers.environments) {
    const value = valueIn(environment, field);
    if (
      typeof value !== "string" ||
      value === only.driver ||
      lost.some((driver) => driver.name === value)
    )
      continue;
    others.set(value, [...(others.get(value) ?? []), environment]);
  }
  for (const [driver, environments] of others)
    findings.push(
      workerDriverRefusal({
        port,
        key,
        reason: "other",
        drivers: [{ name: driver, from: config }],
        unset: { field, environments },
      }),
    );
  if (only.secret === undefined) return findings;
  const secret = only.secret;
  const stored = new Set(Object.keys(workers.secretsStore));
  const missing = new Map<string, string[]>();
  for (const environment of workers.environments) {
    if (valueIn(environment, field) !== only.driver) continue;
    const named = valueIn(environment, `${config}.${secret.field}`);
    const name = typeof named === "string" && named !== "" ? named : secret.fallback;
    if (!stored.has(name)) missing.set(name, [...(missing.get(name) ?? []), environment]);
  }
  for (const [name, environments] of missing)
    findings.push({
      code: "worker_secret_not_in_store",
      file: "runway.yaml",
      line: 0,
      column: 0,
      subject: key,
      message: `${port} (${key}) runs on its \`${only.driver}\` driver in the Workers environment${environments.length === 1 ? "" : "s"} ${environments.join(", ")}, and that driver reads the secret ${name}, which the service's Secrets Store refs do not list, so the Worker would boot with no ${name}`,
      fix: `add ${name} to \`targets.cloudflare-workers.members.<member>.service.secretsStore.secrets\` in runway.yaml and create it in the Cloudflare Secrets Store (never in a file); ADR 0188, amendment of 2026-12-08`,
    });
  return findings;
}
