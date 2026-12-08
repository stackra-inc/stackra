/**
 * Stackra file contract:
 * Purpose: `emitWorkerOrmFunctionFiles`, the two files behind the Workers boot's `import compiledFunctions from
 *          "./orm-functions.worker.mjs"`: the module itself as a stand-in (`export default undefined`) and its type
 *          (`HyperdriveDatabaseOptions["compiledFunctions"]` of `@stackra/database/worker`), so the service type-checks
 *          and bundles right after gen. MikroORM builds each entity's hydrators, comparators and key getters with
 *          `new Function`, which Workers forbid; `compileOrmFunctions` (`@stackra/database/node`) makes them ahead of
 *          time by running MikroORM in Node over the member's entities, which a pure gen cannot do, so the CLI's
 *          Workers export (`genWorkerExporter`, run by `stackra dev` and every Workers build) overwrites the module
 *          right after gen (STA-3765).
 * Boundary: pure. Written only for a Workers boot that connects the Hyperdrive database (`emitWorkerFiles` decides).
 *           With the stand-in in place, the boot passes no `compiledFunctions` and the driver's boot names the missing
 *           compile, which is the error a Worker built without the CLI's export gets.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 1, 2 and 3); ADR 0091 (amended by 0542).
 */
import { WORKER_FILES } from "#core/constants/worker-files.constant";
import { generatedHeader } from "#core/functions/generated-header.function";
import type { GeneratedFile } from "#core/types/generated-file.type";
import type { MemberIR } from "#core/types/member-ir.type";

/**
 * The stand-in entity-functions module of `ir`'s Workers boot and its type declaration.
 *
 * @param ir - the member read by discovery, a service with a Workers target on the Hyperdrive database.
 * @example
 * emitWorkerOrmFunctionFiles(ir).map((file) => file.path);
 * // [".stackra/gen/orm-functions.worker.mjs", ".stackra/gen/orm-functions.worker.d.mts"]
 */
export function emitWorkerOrmFunctionFiles(ir: MemberIR): GeneratedFile[] {
  const header = generatedHeader({
    from: "the Workers target of runway.yaml (database.driver: hyperdrive)",
    purpose: `MikroORM's pre-compiled entity functions for the Workers boot of ${ir.package}; a stand-in until the CLI's Workers export (stackra dev, a Workers build) writes compileOrmFunctions' module here.`,
    boundary:
      "no function here: with `undefined` the boot passes none, and the Hyperdrive driver's boot names the missing " +
      "compile. Never hand-written; gen and the Workers export overwrite it.",
    runtime: "worker",
  });
  return [
    {
      path: WORKER_FILES.ormFunctions,
      content: [header, "export default undefined;", ""].join("\n"),
    },
    {
      path: WORKER_FILES.ormFunctionTypes,
      content: [
        header,
        'import type { HyperdriveDatabaseOptions } from "@stackra/database/worker";',
        "",
        "/** MikroORM's `compiledFunctions` option, or `undefined` before the Workers export compiled them. */",
        'declare const compiledFunctions: HyperdriveDatabaseOptions["compiledFunctions"];',
        "export default compiledFunctions;",
        "",
      ].join("\n"),
    },
  ];
}
