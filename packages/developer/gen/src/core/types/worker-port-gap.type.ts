/**
 * Stackra file contract:
 * Purpose: `WorkerPortGap`, why a port's drivers do not run on Cloudflare Workers in this release and what the author
 *          does instead, as `WORKER_PORT_GAPS` records it and a `worker_driver_not_loadable` refusal prints it; and, for
 *          a port that runs on Workers on one named driver only (`workers`), which driver that is and which secret it
 *          reads, so gen refuses a Workers environment that does not select it or does not put that secret in the
 *          Secrets Store.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 5: fail loudly, at gen time); ADR 0188 (amendment of 2026-12-08).
 */
import type { WorkerOnlyDriver } from "#core/types/worker-only-driver.type";

/** A port with no Workers driver, or with one named Workers driver: the reason, the way round it and the issue. */
export interface WorkerPortGap {
  /** Why the port's other drivers do not run on workerd, in one clause (no full stop). */
  readonly why: string;
  /** What the author does on Workers, in one sentence (no full stop). */
  readonly fix: string;
  /** The Linear issue that tracks the port on Workers (`STA-3671`). */
  readonly tracked: string;
  /**
   * The one driver the port runs on in a Worker, when it has one; absent, the port is not available on Cloudflare
   * Workers in this release at all.
   */
  readonly workers?: WorkerOnlyDriver | undefined;
}
