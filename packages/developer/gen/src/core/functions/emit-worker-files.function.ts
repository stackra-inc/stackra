/**
 * Stackra file contract:
 * Purpose: `emitWorkerFiles`, every file of a service's Workers target (ADR 0542): the Workers wiring (`emitWiring` with
 *          the `worker` variant: worker-loadable candidates only), the Workers boot (`emitWorkerBoot`), the route table
 *          (`emitWorkerRoutes`), the facts Runway reads (`emitWorkerFacts`), the entry (`emitWorkerEntry`) and, for a
 *          boot that connects the Hyperdrive database, the stand-in of MikroORM's pre-compiled entity functions with its
 *          types (`emitWorkerOrmFunctionFiles`; the CLI's Workers export overwrites the module, STA-3765), with the
 *          `worker_driver_not_loadable` refusals of the wiring: a port whose production driver a Worker cannot load
 *          refuses the Workers target instead of falling back to a quieter driver or staying unbound.
 * Boundary: pure. Returns nothing when `ir.workers` is absent, so a service no environment sends to Workers gets exactly
 *           the files it got before. `generateMember` calls it once, after the engine emitters. A member off the
 *           container (`usesContainer`) gets no wiring, as on the engine target. With a refusal, no file is answered and
 *           `generateMember` writes nothing (ADR 0542 decision 5).
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 1, 2 and 5); ADR 0091 (amended by 0542).
 */
import type { StackraManifest } from "@stackra/contracts";

import { WORKER_FILES } from "#core/constants/worker-files.constant";
import { emitWiring } from "#core/functions/emit-wiring.function";
import { emitWorkerBoot } from "#core/functions/emit-worker-boot.function";
import { emitWorkerEntry } from "#core/functions/emit-worker-entry.function";
import { emitWorkerFacts } from "#core/functions/emit-worker-facts.function";
import { emitWorkerOrmFunctionFiles } from "#core/functions/emit-worker-orm-function-files.function";
import { emitWorkerRoutes } from "#core/functions/emit-worker-routes.function";
import { usesContainer } from "#core/functions/uses-container.function";
import type { GenError } from "#core/types/gen-error.type";
import type { GeneratedFile } from "#core/types/generated-file.type";
import type { MemberIR } from "#core/types/member-ir.type";

/**
 * The Workers files of `ir`, or none, and the refusals that stop them.
 *
 * @param ir - the member read by discovery.
 * @param manifest - the manifest built from `ir`.
 * @example
 * const workers = emitWorkerFiles(ir, manifest);
 * if (workers.errors.length === 0) files.push(...workers.files);
 */
export function emitWorkerFiles(
  ir: MemberIR,
  manifest: StackraManifest,
): { readonly files: GeneratedFile[]; readonly errors: GenError[] } {
  if (ir.workers === undefined || ir.layout !== "service") return { files: [], errors: [] };
  const files: GeneratedFile[] = [];
  const errors: GenError[] = [];
  if (usesContainer(ir))
    files.push({ path: WORKER_FILES.wiring, content: emitWiring(ir, "worker", errors) });
  if (errors.length > 0) return { files: [], errors };
  const boot = emitWorkerBoot(ir, manifest);
  if (boot !== undefined) files.push({ path: WORKER_FILES.boot, content: boot });
  // The boot imports the entity functions only when it connects Hyperdrive; nothing else reads them.
  if (boot?.includes("HyperdriveDatabaseDriver.connect(") === true)
    files.push(...emitWorkerOrmFunctionFiles(ir));
  for (const file of [
    emitWorkerRoutes(ir, manifest),
    emitWorkerFacts(ir, manifest),
    emitWorkerEntry(ir, manifest),
  ])
    if (file !== undefined) files.push(file);
  return { files, errors };
}
