/**
 * Stackra file contract:
 * Purpose: `REQUIREMENTS_JOB_ACTOR`, the job principal the Requirements Center acts as when it opens its own isolation
 *          call: the staff-queue sync (a platform call, no scope) and the publishing gate (a call in the member's
 *          scope, `scopeId` added per call).
 * Boundary: data only; a fixed job public id, recorded by the isolation driver like any job's. It carries no
 *           permission: it only opens the row-level-security context the work needs.
 * Runtime: node
 * Governing contract: ADR 0239 (decision 1); ADR 0495 (one isolation transaction per unit of work); STA-3735.
 */
import { type Actor, ActorKind, type PublicId } from "@stackra/contracts";

/** A platform call (no `scopeId`); spread with `scopeId` for a call in one scope. */
export const REQUIREMENTS_JOB_ACTOR: Actor = Object.freeze({
  kind: ActorKind.Job,
  id: "job_01jz0r0e0q0g0a0t0e00000001" as PublicId,
});
