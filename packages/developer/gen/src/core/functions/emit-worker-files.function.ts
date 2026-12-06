/**
 * Stackra file contract:
 * Purpose: `emitWorkerFiles`, every file of a service's Workers target (ADR 0542): the entry (`emitWorkerEntry`), the
 *          route table (`emitWorkerRoutes`) and the facts Runway reads (`emitWorkerFacts`).
 * Boundary: pure. Returns nothing when `ir.workers` is absent, so a service no environment sends to Workers gets exactly
 *           the files it got before. `generateMember` calls it once, after the engine emitters.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 1); ADR 0091 (amended by 0542).
 */
import type { StackraManifest } from "@stackra/contracts";

import type { GeneratedFile } from "#core/types/generated-file.type";
import type { MemberIR } from "#core/types/member-ir.type";

/**
 * The Workers files of `ir`, or none.
 *
 * @throws Error when `ir.workers` is set, until lane `router` (STA-3397) fills it.
 * @example
 * files.push(...emitWorkerFiles(ir, manifest));
 */
export function emitWorkerFiles(ir: MemberIR, _manifest: StackraManifest): GeneratedFile[] {
  if (ir.workers === undefined) return [];
  throw new Error("not implemented in contract: emitWorkerFiles (STA-3397, lane router)");
}
