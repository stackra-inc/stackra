/**
 * Stackra file contract:
 * Purpose: `workerDriverRefusal`, the refusal `worker_driver_not_loadable`: a port of a service sent to Workers whose
 *          production driver a Worker cannot load (`isWorkerLoadable`), so the Workers wiring would either fall back to
 *          another driver without a word (a `memory` store in production) or leave the port unbound. It names the
 *          port, its key, the driver or drivers the Worker cannot load with their entries, and what the Worker would
 *          have taken instead, so the author fixes the driver, not the symptom.
 * Boundary: pure; builds one finding and decides nothing. `emitWiring` (the `worker` variant) detects the cases:
 *           a default the engine wiring prints (a follow-the-system or forced driver) or the engine's only driver that
 *           a Worker drops, a driver Runway's config of a Workers environment selects that a Worker cannot load, a
 *           choice the engine leaves open that the Workers filter narrows to one driver, and a port the engine binds
 *           and the Worker cannot. A refusal, never a warning: a production Worker
 *           on the wrong driver fails late and quietly (ADR 0542 decision 5, "fail loudly"). A port listed in
 *           `WORKER_PORT_GAPS` says so: with no `workers` row it is not available on Workers in this release, with one
 *           it runs there on that driver only (`KeyProvider` on `secret`); either way the message says why and names
 *           the issue, and its fix is the table's, not the generic one. The `unset` reason (a Workers environment that
 *           does not select the port's one Workers driver) and the `other` reason (one that selects another driver the
 *           Worker loads but must not take) name the field and the environments. So does the `configDefault` reason
 *           (STA-3791): any other port whose selecting config field defaults to a driver a Worker cannot load
 *           (`PrivacyConfig.store` was `repository`), where a Workers environment leaves that field unset; its fix
 *           names the value to set in runway.yaml and the drivers a Worker loads, ahead of the generic advice.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 5); ADR 0294 (decision 26: the driver registry); ADR 0231 (snake_case codes);
 *                     STA-3671 (the named gaps); STA-3791 (a config class's default).
 */
import { WORKER_PORT_GAPS } from "#core/constants/worker-port-gaps.constant";
import type { GenError } from "#core/types/gen-error.type";
import type { RefusedWorkerDriver } from "#core/types/refused-worker-driver.type";
import type { WorkerDriverRefusalInput } from "#core/types/worker-driver-refusal-input.type";

/** A driver as the message prints it: `` `zitadel` (@stackra/identity/node) ``. */
const named = (driver: RefusedWorkerDriver): string => `\`${driver.name}\` (${driver.from})`;

/**
 * The `worker_driver_not_loadable` refusal of one port.
 *
 * @param input - the port, its key, the reason, the drivers a Worker cannot load and what it would take instead.
 * @example
 * workerDriverRefusal({ port: "ServiceTokens", key: "identity.ServiceTokens", reason: "default",
 *   drivers: [{ name: "zitadel", from: "@stackra/identity/node" }], instead: "memory" });
 * // { code: "worker_driver_not_loadable", subject: "identity.ServiceTokens", ... }
 */
export function workerDriverRefusal(input: WorkerDriverRefusalInput): GenError {
  const drivers = input.drivers.map(named).join(", ");
  const environments = input.unset?.environments ?? [];
  const one = environments.length === 1;
  const where = `the Workers environment${one ? "" : "s"} ${environments.join(", ")} of runway.yaml`;
  const field = input.unset?.field ?? "its config";
  const what = {
    default: `takes ${drivers} by default on the engine`,
    only: `has ${drivers} as its only driver on the engine`,
    configured: `is set to ${drivers} by the config of a Workers environment in runway.yaml`,
    narrowed: `leaves its choice to the engine's config among drivers that include ${drivers}`,
    unbound: `is bound on the engine through ${drivers}`,
    unset: `is chosen by \`${field}\`, which ${where} leave${one ? "s" : ""} unset, so the config's default ${input.drivers.length === 0 ? "" : `among ${drivers} `}would run`,
    configDefault: `defaults to ${drivers} through \`${field}\`, which ${where} leave${one ? "s" : ""} unset`,
    other: `is set to ${input.drivers.map((driver) => `\`${driver.name}\``).join(", ")} by \`${field}\` in ${where}`,
  }[input.reason];
  const outcome =
    input.reason === "unset" || input.reason === "configDefault"
      ? "refuse the port at its first call on Cloudflare"
      : input.instead === undefined
        ? "leave the port unbound"
        : `take \`${input.instead}\` instead without a word`;
  // A port of WORKER_PORT_GAPS says so, and why, instead of the generic advice: not available on Workers at all, or
  // available there on one named driver only.
  const gap = Object.hasOwn(WORKER_PORT_GAPS, input.port)
    ? WORKER_PORT_GAPS[input.port]
    : undefined;
  const notAvailable =
    gap === undefined
      ? ""
      : gap.workers === undefined
        ? `. ${input.port} is not available on Cloudflare Workers in this release: ${gap.why} (${gap.tracked})`
        : `. On Cloudflare Workers ${input.port} runs on its \`${gap.workers.driver}\` driver only: ${gap.why} (${gap.tracked})`;
  // `other`: the Worker loads the driver, so the refusal is the gap's reason alone
  // `other`, and `unset` with no driver the Worker drops (a per-isolate store it loads): the gap's reason alone
  const consequence =
    input.reason === "other" || input.drivers.length === 0
      ? ""
      : `, but a Worker cannot load ${input.drivers.length === 1 ? "it" : "them"}, so the Workers wiring would ${outcome}`;
  // A config default is fixed where it is chosen: the Workers environments' config in runway.yaml names a driver the
  // Worker loads, or the driver itself learns to run on workerd (the generic advice that follows).
  const loadable = (input.loadable ?? []).map((name) => `\`${name}\``).join(", ");
  const setIt =
    input.reason === "configDefault"
      ? `set \`${field}\` to a driver a Worker loads${loadable === "" ? "" : ` (${loadable})`} in the config of ${where} (\`defaults.service.config\`), or `
      : "";
  return {
    code: "worker_driver_not_loadable",
    file: "runway.yaml",
    line: 0,
    column: 0,
    subject: input.key,
    message: `${input.port} (${input.key}) ${what}${consequence}${notAvailable}`,
    fix:
      gap?.fix ??
      `${setIt}give ${input.port} a driver a Worker loads: a web-standard driver declares \`Driver(${input.port}, { runtimes: ["node", "worker"] })\` and its package's manifest lists it, or the package adds a \`./worker\` driver; until then keep this service off \`cloudflare-workers\` in runway.yaml`,
  };
}
