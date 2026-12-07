/**
 * Stackra file contract:
 * Purpose: `WorkerPortGap`, why a port has no driver that runs on Cloudflare Workers in this release and what the
 *          author does instead, as `WORKER_PORT_GAPS` records it and a `worker_driver_not_loadable` refusal prints it.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 5: fail loudly, at gen time).
 */

/** A port with no Workers driver yet: the reason, the way round it and the issue that tracks the driver. */
export interface WorkerPortGap {
  /** Why none of the port's drivers runs on workerd, in one clause (no full stop). */
  readonly why: string;
  /** What the author does until a Workers driver ships, in one sentence (no full stop). */
  readonly fix: string;
  /** The Linear issue that tracks a Workers driver for the port (`STA-3671`). */
  readonly tracked: string;
}
