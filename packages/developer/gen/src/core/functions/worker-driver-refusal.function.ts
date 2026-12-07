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
 *           `WORKER_PORT_GAPS` is not available on Workers in this release: its message says so and why, names the
 *           issue that tracks a Workers driver, and its fix is the table's, not the generic one.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 5); ADR 0294 (decision 26: the driver registry); ADR 0231 (snake_case codes);
 *                     STA-3671 (the named gaps).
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
  const what = {
    default: `takes ${drivers} by default on the engine`,
    only: `has ${drivers} as its only driver on the engine`,
    configured: `is set to ${drivers} by the config of a Workers environment in runway.yaml`,
    narrowed: `leaves its choice to the engine's config among drivers that include ${drivers}`,
    unbound: `is bound on the engine through ${drivers}`,
  }[input.reason];
  const outcome =
    input.instead === undefined
      ? "leave the port unbound"
      : `take \`${input.instead}\` instead without a word`;
  // A port with no Workers driver in this release says so, and why, instead of the generic advice.
  const gap = Object.hasOwn(WORKER_PORT_GAPS, input.port)
    ? WORKER_PORT_GAPS[input.port]
    : undefined;
  const notAvailable =
    gap === undefined
      ? ""
      : `. ${input.port} is not available on Cloudflare Workers in this release: ${gap.why} (${gap.tracked})`;
  return {
    code: "worker_driver_not_loadable",
    file: "runway.yaml",
    line: 0,
    column: 0,
    subject: input.key,
    message: `${input.port} (${input.key}) ${what}, but a Worker cannot load ${input.drivers.length === 1 ? "it" : "them"}, so the Workers wiring would ${outcome}${notAvailable}`,
    fix:
      gap?.fix ??
      `give ${input.port} a driver a Worker loads: a web-standard driver declares \`Driver(${input.port}, { runtimes: ["node", "worker"] })\` and its package's manifest lists it, or the package adds a \`./worker\` driver; until then keep this service off \`cloudflare-workers\` in runway.yaml`,
  };
}
