/**
 * Stackra file contract:
 * Purpose: `WorkerDriverRefusalInput`, what a `worker_driver_not_loadable` refusal is about: the port, its key, why its
 *          driver matters, the drivers a Worker cannot load and what the Workers wiring would take instead
 *          (`workerDriverRefusal`).
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 5).
 */
import type { RefusedWorkerDriver } from "#core/types/refused-worker-driver.type";

/** What a refusal is about. */
export interface WorkerDriverRefusalInput {
  /** The port class name (`ServiceTokens`). */
  readonly port: string;
  /** The port key in the wiring (`identity.ServiceTokens`). */
  readonly key: string;
  /**
   * Why the driver matters: `default` (the engine wiring prints it as the port's default), `only` (the engine's only
   * driver), `configured` (Runway's config of a Workers environment selects it), `narrowed` (the engine has several
   * and no default, and the Worker filter leaves one), `unbound` (the engine binds the port and the Worker loads none
   * of its drivers) or `unset` (a port that runs on Workers on one named driver only, `WORKER_PORT_GAPS`, whose
   * selecting config a Workers environment does not set, so the config's default, which a Worker cannot load, would
   * run) or `other` (such a port set by a Workers environment to another driver a Worker loads but must not take,
   * such as a per-isolate `memory` store).
   */
  readonly reason: "default" | "only" | "configured" | "narrowed" | "unbound" | "unset" | "other";
  /** The drivers the Worker cannot load. */
  readonly drivers: readonly RefusedWorkerDriver[];
  /** The driver the Workers wiring would take instead, when it would take one. */
  readonly instead?: string | undefined;
  /**
   * With `unset` or `other`: the config field that selects the driver (`tenancy.tenant_keys.driver`) and the Workers
   * environments that leave it unset or set it to another driver.
   */
  readonly unset?: { readonly field: string; readonly environments: readonly string[] } | undefined;
}
