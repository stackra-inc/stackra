/**
 * Stackra file contract:
 * Purpose: `WORKER_PLATFORM`, what the Workers service runtime reports to the one environment reader
 *          (`readEnvironment`, STA-2844) about where an isolate runs: a deployed Cloudflare platform unless the binding
 *          named by `variable` declares a developer machine (`local` for a local `wrangler dev`, `test` for the
 *          workerd test harness), mirroring what `encore run` and `encore test` report on the engine target.
 * Boundary: data only. Fail closed: an unset or unknown value is the deployed platform, where `dev` and `test` are
 *           refused and an unset `STACKRA_ENVIRONMENT` reads as `staging`, so a Worker never runs as `dev` because a
 *           variable was forgotten. Runway never writes `variable` for a deployment (the same rule the reader states
 *           for the engine's platform metadata); only the local tools do.
 * Runtime: worker
 * Governing contract: ADR 0296 (amendment 2026-11-26: the environment comes from the runtime only); ADR 0542
 *                     (decision 1); STA-2844.
 */

/** The platform reports of a Workers isolate. */
export const WORKER_PLATFORM = {
  /** The binding a local tool sets to declare a developer machine. */
  variable: "STACKRA_WORKER_PLATFORM",
  /** What a deployed Worker reports: no name, no type, the Cloudflare cloud. */
  deployed: { name: "", type: "", cloud: "cloudflare" },
  /** What each developer-machine value reports, as `encore run` (`local`) and `encore test` (`test`) do. */
  machines: {
    local: { name: "local", type: "development", cloud: "local" },
    test: { name: "test", type: "test", cloud: "local" },
  },
} as const;
