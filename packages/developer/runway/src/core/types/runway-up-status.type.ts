/**
 * Stackra file contract:
 * Purpose: `RunwayUpStatus`, the state of one stage of `runway up` (STA-3856) in a run's summary and in the resume file:
 *          what the stage did this run (`done`, `skipped`, `waiting`, `unavailable`, `failed`), what a plan run listed
 *          (`planned`), a stage a resumed run passed because an earlier run finished it (`kept`), and a stage the run
 *          never reached (`pending`).
 * Boundary: type only.
 * Runtime: isomorphic
 * Governing contract: owner ruling 2026-12-09 ("runway run should handle all e2e"); STA-3856.
 */

/**
 * The state of one stage:
 * - `done`: applied and verified this run;
 * - `skipped`: nothing to do for this product and environment (no data target, no gateway host, no record);
 * - `waiting`: stopped for the owner (the DNS records); the run resumes from it with the owner's word;
 * - `unavailable`: this version of Runway does not have the stage yet (a G-lane that has not landed);
 * - `failed`: the stage or its verify failed; the run stops and resumes from it;
 * - `planned`: a plan run (`--names`) listed what the stage would create, and changed nothing;
 * - `kept`: a resumed run passed it, since an earlier run finished it;
 * - `pending`: the run stopped before it.
 */
export type RunwayUpStatus =
  | "done"
  | "skipped"
  | "waiting"
  | "unavailable"
  | "failed"
  | "planned"
  | "kept"
  | "pending";
