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
   * and no default, and the Worker filter leaves one) or `unbound` (the engine binds the port and the Worker loads none
   * of its drivers).
   */
  readonly reason: "default" | "only" | "configured" | "narrowed" | "unbound";
  /** The drivers the Worker cannot load. */
  readonly drivers: readonly RefusedWorkerDriver[];
  /** The driver the Workers wiring would take instead, when it would take one. */
  readonly instead?: string | undefined;
}
