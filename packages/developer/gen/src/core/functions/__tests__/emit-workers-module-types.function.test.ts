/**
 * Stackra file contract:
 * Purpose: unit tests of `emitWorkersModuleTypes` (STA-2856): a service whose generated wiring imports a package's
 *          `./worker` entry gets an ambient `cloudflare:workers` module declaring `env`, as a script (no top-level
 *          import or export, so the declaration stays ambient); a service whose generated files import none, and an
 *          app or a package, get none.
 * Boundary: test only; runs on the IR fixtures.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 5).
 */
import { describe, expect, it } from "@stackra/testing";

import { emitWorkersModuleTypes } from "#core/functions/emit-workers-module-types.function";
import { COMMERCE_IR } from "#core/__tests__/fixtures/commerce-ir.fixture";
import { LOYALTY_KIT_IR } from "#core/__tests__/fixtures/loyalty-kit-ir.fixture";
import { WEB_APP_IR } from "#core/__tests__/fixtures/web-app-ir.fixture";

/** A generated wiring that lists a Workers driver as a lazy import. */
const WIRING = {
  path: ".stackra/gen/wiring.ts",
  content: '"workers": () => import("@stackra/cache/worker").then((m) => m.WorkersCacheDriver),',
};

describe("emitWorkersModuleTypes", () => {
  it("declares env as an ambient module for a service whose wiring imports a ./worker entry", () => {
    const file = emitWorkersModuleTypes(COMMERCE_IR, [WIRING]);
    expect(file?.path).toBe(".stackra/gen/cloudflare-workers.d.ts");
    const content = file?.content ?? "";
    expect(content).toContain('declare module "cloudflare:workers" {');
    expect(content).toContain("export const env: object;");
    expect(content).not.toMatch(/^(import|export) /m);
  });

  it("writes nothing when no generated file imports a ./worker entry, or outside a service", () => {
    const node = { ...WIRING, content: 'import("@stackra/cache/node")' };
    expect(emitWorkersModuleTypes(COMMERCE_IR, [node])).toBeUndefined();
    expect(emitWorkersModuleTypes(COMMERCE_IR, [{ ...WIRING, path: "src/x.ts" }])).toBeUndefined();
    expect(emitWorkersModuleTypes(WEB_APP_IR, [WIRING])).toBeUndefined();
    expect(emitWorkersModuleTypes(LOYALTY_KIT_IR, [WIRING])).toBeUndefined();
  });
});
