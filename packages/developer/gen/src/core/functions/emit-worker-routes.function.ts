/**
 * Stackra file contract:
 * Purpose: `emitWorkerRoutes`, `.stackra/worker/routes.ts` of a Workers service: one `WorkerRoute` row per row of
 *          `encoreAdapterTargets(ir, manifest)` (actions and queries, then controllers), with the same method, path,
 *          anonymous flag, raw flag, action and input classes and `execute` body the engine's `api.ts` prints: an action
 *          or a query runs `new ActionPipeline(container).execute(Class, input, { actor, ...requestCallOptions(request),
 *          ...call })`, a controller `container.get(Controller).handle(request)` under `method: "*"`.
 * Boundary: pure. The same rows feed both targets, so a call answers the same on either; typed mode (Encore's auth
 *           handler) has no Workers form, so a typed member's routes are emitted raw, as ADR 0237's note makes every
 *           adapter. A hosted entry's input class is not known here, so its query string is not coerced (the engine's
 *           shortcut, kept the same). A controller's wildcard stays `/*` (the Workers matcher's form); Encore's `*rest`
 *           naming is the engine's alone. Class names are imported once each, a clash taking a numbered alias. Header
 *           `Runtime: worker`. No row means no file.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 1); ADR 0237 (STA-2577 note).
 */
import type { StackraManifest } from "@stackra/contracts";

import { WORKER_FILES } from "#core/constants/worker-files.constant";
import { encoreAdapterTargets } from "#core/functions/encore-adapter-targets.function";
import { generatedHeader } from "#core/functions/generated-header.function";
import { importLines } from "#core/functions/import-lines.function";
import { shapeOfRef } from "#core/functions/shape-of-ref.function";
import type { ClassRef } from "#core/types/class-ref.type";
import type { GeneratedFile } from "#core/types/generated-file.type";
import type { MemberIR } from "#core/types/member-ir.type";

/** The local names this file always binds, which a member class never takes. */
const RESERVED = ["ActionPipeline", "requestCallOptions", "routes", "WorkerRoute"];

/**
 * The route table of `ir`, or `undefined` without a Workers target or without a route.
 *
 * @param ir - the member read by discovery, with its Workers target.
 * @param manifest - the manifest built from `ir`, whose entries carry the derived endpoints.
 * @example
 * emitWorkerRoutes(ir, manifest)?.path; // ".stackra/worker/routes.ts"
 */
export function emitWorkerRoutes(
  ir: MemberIR,
  manifest: StackraManifest,
): GeneratedFile | undefined {
  if (ir.workers === undefined || ir.layout !== "service") return undefined;
  const imports = new Map<string, Map<string, boolean>>();
  const local = new Map<string, string>();
  const taken = new Set(RESERVED);
  const use = (from: string, name: string, typeOnly: boolean): void => {
    const names = imports.get(from) ?? new Map<string, boolean>();
    names.set(name, typeOnly && names.get(name) !== false);
    imports.set(from, names);
  };
  /** The local name a class is printed by, importing it once; a clash gets a numbered alias. */
  const ref = (target: ClassRef): string => {
    const key = `${target.from}#${target.name}`;
    let name = local.get(key);
    if (name === undefined) {
      name = target.name;
      for (let index = 2; taken.has(name); index += 1) name = `${target.name}${index}`;
      taken.add(name);
      local.set(key, name);
    }
    use(target.from, name === target.name ? name : `${target.name} as ${name}`, false);
    return name;
  };

  const targets = encoreAdapterTargets(ir, manifest);
  const rows: string[] = [];
  for (const target of targets.actions) {
    const { entry, key, method, path } = target;
    const type = ref({ name: target.className, from: target.importPath });
    const shape =
      entry["input"] === undefined || target.hosted !== undefined
        ? undefined
        : shapeOfRef(ir, entry["input"]);
    rows.push(
      `  // ${method} ${path}: ${key} through the action pipeline.`,
      "  {",
      `    method: ${JSON.stringify(method.toUpperCase())},`,
      `    path: ${JSON.stringify(path)},`,
      `    anonymous: ${entry["anonymous"] === true},`,
      `    action: ${type},`,
      ...(shape === undefined
        ? []
        : [`    input: ${ref({ name: shape.name, from: shape.importPath })},`]),
      "    execute: (container, input, actor, request, call) =>",
      `      new ActionPipeline(container).execute(${type}, input as never, { actor, ...requestCallOptions(request), ...call }),`,
      "  },",
    );
  }
  for (const controller of targets.controllers) {
    const type = ref({ name: controller.name, from: controller.from });
    rows.push(
      `  // ${controller.path}: ${controller.name}, a raw controller, behind the same guards.`,
      "  {",
      '    method: "*",',
      `    path: ${JSON.stringify(controller.path)},`,
      "    anonymous: true,",
      "    raw: true,",
      `    execute: (container, _input, _actor, request) => container.get(${type}).handle(request),`,
      "  },",
    );
  }
  if (rows.length === 0) return undefined;
  if (targets.actions.length > 0) {
    use("@stackra/actions", "ActionPipeline", false);
    use("@stackra/actions", "requestCallOptions", false);
  }
  use("@stackra/app/worker", "WorkerRoute", true);

  const header = generatedHeader({
    from: "stackra.manifest.json (the own and hosted actions and queries with an endpoint, and the controllers)",
    purpose:
      `the Workers route table of ${ir.package}: one row per action, query and controller, the rows the engine's ` +
      "api.ts serves, each answered through createWorkerService's guarded path.",
    boundary:
      "every row is raw: the guards, the authentication (CallAuthenticator), the anonymous actor only where the row " +
      "lists it, the scope and the call run in serveGuardedCall and the action pipeline, never here.",
    runtime: "worker",
  });
  return {
    path: WORKER_FILES.routes,
    content: [
      header,
      ...importLines(imports),
      "",
      `/** The routes of ${ir.package}, in the engine's order. */`,
      "export const routes: readonly WorkerRoute[] = [",
      ...rows,
      "];",
      "",
    ].join("\n"),
  };
}
