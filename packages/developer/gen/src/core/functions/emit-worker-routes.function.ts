/**
 * Stackra file contract:
 * Purpose: `emitWorkerRoutes`, `.stackra/worker/routes.ts` of a Workers service: one `WorkerRoute` row per row of
 *          `encoreAdapterTargets(ir, manifest)` (actions and controllers), with the same method, path, anonymous flag,
 *          raw flag, action and input classes and `execute` body the engine's `api.ts` prints.
 * Boundary: pure. The same rows feed both targets, so a call answers the same on either; typed mode (Encore's auth
 *           handler) has no Workers form, so a typed member's routes are emitted raw, as ADR 0237's note makes every
 *           adapter. Header `Runtime: worker`.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 1); ADR 0237 (STA-2577 note).
 */
import type { StackraManifest } from "@stackra/contracts";

import type { GeneratedFile } from "#core/types/generated-file.type";
import type { MemberIR } from "#core/types/member-ir.type";

/**
 * The route table of `ir`, or `undefined` without a Workers target.
 *
 * @throws Error when `ir.workers` is set, until lane `router` (STA-3397) fills it.
 */
export function emitWorkerRoutes(
  ir: MemberIR,
  _manifest: StackraManifest,
): GeneratedFile | undefined {
  if (ir.workers === undefined) return undefined;
  throw new Error("not implemented in contract: emitWorkerRoutes (STA-3397, lane router)");
}
