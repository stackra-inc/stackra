/**
 * Stackra file contract:
 * Purpose: `WorkerTargetIR`, the Workers target of a service as gen reads it from `runway.yaml` (ADR 0542 decision 2):
 *          the environments that send the service to the `cloudflare-workers` destination, and the Runway member
 *          settings gen copies into the generated entry (version proof, probes, Secrets Store refs, cron mode).
 * Boundary: a type only. Present on `MemberIR.workers` only for a service at least one environment sends to Workers;
 *           absent, gen writes no Workers file and the engine output is byte for byte what it was.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 1, 2 and 4); ADR 0091 (amended by 0542: the Workers build output).
 */

/** The Workers target of one service. */
export interface WorkerTargetIR {
  /** The environments (`staging`, `production`) whose `destinations.services` is `cloudflare-workers`. */
  readonly environments: readonly string[];

  /**
   * How Cron Triggers drive the scheduler: `tick` runs one minute trigger that ticks every cron and stored schedule
   * (time zones honoured), `triggers` gives each UTC cron action its own trigger that fires it (ADR 0542 decision 4).
   */
  readonly cronMode: "tick" | "triggers";

  /** The Secrets Store refs: env name to binding. Empty when every secret is a Worker secret. */
  readonly secretsStore: Readonly<Record<string, string>>;

  /** The version proof names (Runway's `WORKER_VERSION`). */
  readonly version: {
    readonly binding: string;
    readonly header: string;
    readonly route: string;
  };

  /** The probe paths. */
  readonly probes: { readonly health: string; readonly ready: string };
}
