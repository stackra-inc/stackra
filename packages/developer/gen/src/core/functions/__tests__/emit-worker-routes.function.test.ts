/**
 * Stackra file contract:
 * Purpose: unit tests of `emitWorkerRoutes`: a Workers service gets `.stackra/worker/routes.ts` with one row per action
 *          and query the engine's `api.ts` adapts (same method, path, anonymous flag, action and input classes, and the
 *          action pipeline body) and one `*` raw row per controller with its `/*` wildcard kept; a typed-mode member's
 *          rows are raw too; the header says `Runtime: worker`; a service with no Workers target gets no file.
 * Boundary: test only; runs on the commerce IR fixture and the manifest `buildManifest` derives from it.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 1); ADR 0237 (STA-2577 note).
 */
import { describe, expect, it } from "@stackra/testing";

import { COMMERCE_IR } from "#core/__tests__/fixtures/commerce-ir.fixture";
import { WORKER_NOTES_IR } from "#core/__tests__/fixtures/worker-notes-ir.fixture";
import { buildManifest } from "#core/functions/build-manifest.function";
import { emitWorkerRoutes } from "#core/functions/emit-worker-routes.function";
import { encoreAdapterTargets } from "#core/functions/encore-adapter-targets.function";
import type { DeclaredClass } from "#core/types/declared-class.type";
import type { MemberIR } from "#core/types/member-ir.type";

/** A raw controller of the commerce service with a wildcard path. */
const HOOKS: DeclaredClass = {
  name: "StripeHooksController",
  kind: "controller",
  module: "orders",
  file: "src/modules/orders/controllers/stripe-hooks.controller.ts",
  importPath: "#modules/orders/controllers/stripe-hooks.controller",
  options: { path: "/hooks/stripe/*" },
  deps: [],
  facets: [],
  methods: ["handle"],
  refusals: [],
  statics: {},
  traits: [],
};

describe(emitWorkerRoutes, () => {
  const ir: MemberIR = {
    ...COMMERCE_IR,
    classes: [...COMMERCE_IR.classes, HOOKS],
    workers: WORKER_NOTES_IR.workers,
  };
  const manifest = buildManifest(ir).manifest;
  const content = emitWorkerRoutes(ir, manifest)?.content ?? "";

  it("writes one row per engine endpoint, with its method, path, flags and pipeline body", () => {
    expect(emitWorkerRoutes(ir, manifest)?.path).toBe(".stackra/worker/routes.ts");
    const targets = encoreAdapterTargets(ir, manifest);
    expect(targets.actions.length).toBeGreaterThan(0);
    for (const target of targets.actions) {
      expect(content).toContain(
        `    method: ${JSON.stringify(target.method.toUpperCase())},\n    path: ${JSON.stringify(target.path)},`,
      );
      expect(content).toContain(
        `new ActionPipeline(container).execute(${target.className}, input as never, { actor, ...requestCallOptions(request), ...call })`,
      );
    }
    expect(content).toContain(
      'import { ActionPipeline, requestCallOptions } from "@stackra/actions";',
    );
    expect(content).toContain(
      'import { runController, type WorkerRoute } from "@stackra/app/worker";',
    );
    expect(content).toContain("export const routes: readonly WorkerRoute[] = [");
  });

  it("writes a controller as a raw * row keeping its /* wildcard", () => {
    expect(content).toContain(
      '    method: "*",\n    path: "/hooks/stripe/*",\n    anonymous: true,\n    raw: true,',
    );
    expect(content).toContain(
      "execute: (container, _input, actor, request, call) => runController(container, StripeHooksController, actor, request, call),",
    );
  });

  it("writes a typed-mode member's rows raw too", () => {
    const typed = { ...ir, encoreEndpoints: { mode: "typed" } } as MemberIR;
    expect(emitWorkerRoutes(typed, manifest)?.content).toBe(content);
  });

  it("says Runtime: worker and writes nothing without a Workers target", () => {
    expect(content).toContain(" * Runtime: worker");
    expect(emitWorkerRoutes(COMMERCE_IR, manifest)).toBeUndefined();
  });
});
