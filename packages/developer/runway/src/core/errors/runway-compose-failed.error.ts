/**
 * Stackra file contract:
 * Purpose: `RunwayComposeFailedError`, thrown when a step of the Compose target ran and failed its check (loop 1 step
 *          10, STA-3273): the no-network smoke (the image started without its variables, or never answered
 *          `/healthz`), or `up` (a service never became healthy, or a one-off exited non-zero).
 * Boundary: carries the step and what failed, with the container's last log lines when there are any; never a secret
 *           value (the smoke uses placeholders, and the logs print names). Distinct from `RunwayUnresolvedError`, which
 *           means something was missing before the step could run.
 * Runtime: isomorphic
 * Governing contract: the 2026-12-04 loop 1 plan, step 10.
 */

/** A Compose step that ran and failed. */
export class RunwayComposeFailedError extends Error {
  /** The step that failed (`smoke`, `up`). */
  readonly step: string;

  /**
   * @param step - the step that failed.
   * @param message - what failed, and the last log lines when there are any.
   */
  constructor(step: string, message: string) {
    super(`compose ${step} failed: ${message}`);
    this.name = "RunwayComposeFailedError";
    this.step = step;
  }
}
