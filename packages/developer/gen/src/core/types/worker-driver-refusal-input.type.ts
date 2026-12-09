/**
 * Stackra file contract:
 * Purpose: `WorkerDriverRefusalInput`, what a `worker_driver_not_loadable` refusal is about: the port, its key, why its
 *          driver matters, the drivers a Worker cannot load and what the Workers wiring would take instead
 *          (`workerDriverRefusal`).
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 5); STA-3791 (a config class's default).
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
   * driver), `configured` (Runway's config of a Workers environment selects it), `configDefault` (the config field
   * that selects the port's driver defaults to it, and a Workers environment leaves that field unset, STA-3791),
   * `narrowed` (the engine has several and no default, and the Worker filter leaves one) or `unbound` (the engine
   * binds the port and the Worker loads none of its drivers).
   */
  readonly reason: "default" | "only" | "configured" | "configDefault" | "narrowed" | "unbound";
  /** The drivers the Worker cannot load. */
  readonly drivers: readonly RefusedWorkerDriver[];
  /** The driver the Workers wiring would take instead, when it would take one. */
  readonly instead?: string | undefined;
  /**
   * With `configDefault`: the config field that selects the driver, as `<config key>.<field>` (`privacy.store`), so
   * the message names the value to set in runway.yaml.
   */
  readonly config?: string | undefined;
  /** With `configDefault`: the drivers of the port a Worker does load (`memory`), for the fix to name. */
  readonly loadable?: readonly string[] | undefined;
}
