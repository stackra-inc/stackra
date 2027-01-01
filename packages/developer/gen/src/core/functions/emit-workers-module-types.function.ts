/**
 * Stackra file contract:
 * Purpose: `emitWorkersModuleTypes`, the type-only `cloudflare:workers` module of a service whose generated wiring
 *          imports a package's `./worker` entry (`.stackra/gen/cloudflare-workers.d.ts`). The engine wiring lists
 *          every driver of a port, the Workers ones too, as lazy imports; inside the monorepo the service's program
 *          follows them to the package's source (`@stackra/source`), whose `worker-binding` function imports `env`
 *          from `cloudflare:workers`. The package declares that module for its own typecheck only, so without this
 *          file the service fails to typecheck with TS2307. The declaration names only `env`, as each package does.
 * Boundary: pure; types only, nothing runs from it. Written only for a service whose generated `.stackra/gen` files
 *           import a `/worker` entry. A Worker member keeps the full type from `wrangler types`; a service is never
 *           one, so the two never meet in one program.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 5: the Workers drivers beside the engine ones); ADR 0127 2026-10-24 note
 *                     (`./worker` entry); STA-2856.
 */
import { generatedHeader } from "#core/functions/generated-header.function";
import type { GeneratedFile } from "#core/types/generated-file.type";
import type { MemberIR } from "#core/types/member-ir.type";

/** A static or lazy import of a package's `./worker` entry (`"@stackra/cache/worker"`). */
const WORKER_ENTRY_IMPORT = /["']@[\w-]+\/[\w-]+\/worker["']/;

/**
 * The declaration file of a service, or undefined when none of its generated `.stackra/gen` files imports a
 * `./worker` entry (or it is not a service).
 *
 * @param ir - the member read by discovery.
 * @param files - the member's generated files so far.
 * @example
 * emitWorkersModuleTypes(serviceIr, files)?.path; // ".stackra/gen/cloudflare-workers.d.ts"
 */
export function emitWorkersModuleTypes(
  ir: MemberIR,
  files: readonly GeneratedFile[],
): GeneratedFile | undefined {
  if (ir.layout !== "service") return undefined;
  if (
    !files.some(
      (file) =>
        file.path.startsWith(".stackra/gen/") &&
        file.path.endsWith(".ts") &&
        WORKER_ENTRY_IMPORT.test(file.content),
    )
  )
    return undefined;
  return {
    path: ".stackra/gen/cloudflare-workers.d.ts",
    content: [
      generatedHeader({
        from: "the `./worker` entries the generated wiring imports",
        purpose: `the Workers runtime module those entries read, so ${ir.package}'s own program typechecks.`,
        boundary:
          "types only, for this member's own program; a Worker member reads the full type from wrangler types.",
        runtime: "isomorphic",
      }),
      'declare module "cloudflare:workers" {',
      "  /** The Worker's bindings by name. */",
      "  export const env: object;",
      "}",
      "",
    ].join("\n"),
  };
}
