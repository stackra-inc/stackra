/**
 * Stackra file contract:
 * Purpose: unit tests of `checkProbePaths`: the probe owner's own action or query endpoint and its controller on
 *          `/healthz` or `/readyz` are refused as `probe_path_taken`, naming the route and the declaring file; a
 *          trailing slash (`/healthz/`) counts too; a route elsewhere and a wildcard controller pass; a service that does not own the probes is not checked.
 * Boundary: test only; runs on the commerce IR fixture and the manifest `buildManifest` derives from it.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0091 (amendment of 2026-12-05: the probe routes); STA-3274
 *                     (review MEDIUM-2).
 */
import type { StackraManifest } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { buildManifest } from "#core/functions/build-manifest.function";
import { checkProbePaths } from "#core/functions/check-probe-paths.function";
import type { DeclaredClass } from "#core/types/declared-class.type";
import type { MemberIR } from "#core/types/member-ir.type";
import { COMMERCE_IR } from "#core/__tests__/fixtures/commerce-ir.fixture";

/** A controller of the orders module on `path`. */
function controller(name: string, path: string): DeclaredClass {
  return {
    name,
    kind: "controller",
    module: "orders",
    file: `src/modules/orders/raw/${name}.controller.ts`,
    importPath: `#modules/orders/raw/${name}.controller`,
    options: { path },
    deps: [],
    facets: [],
    methods: ["handle"],
    refusals: [],
    statics: {},
    traits: [],
  };
}

describe(checkProbePaths, () => {
  const built = buildManifest(COMMERCE_IR).manifest;
  const entries = built.actions ?? [];
  const cancel = entries.find((entry) => entry.key === "orders.order.cancel@1");
  const onProbe: StackraManifest = {
    ...built,
    actions: entries.map((entry) =>
      entry === cancel ? { ...entry, endpoint: { method: "GET", path: "/readyz" } } : entry,
    ) as NonNullable<StackraManifest["actions"]>,
  };
  const owner: MemberIR = {
    ...COMMERCE_IR,
    probes: true,
    classes: [
      ...COMMERCE_IR.classes,
      controller("HealthController", "/healthz/"),
      controller("AuthController", "/api/auth/*"),
    ],
  };

  it("refuses the owner's endpoint and controller on a probe path, naming the route and file", () => {
    const errors = checkProbePaths(owner, onProbe);
    expect(errors.map(({ code, subject, file }) => [code, subject, file])).toEqual([
      [
        "probe_path_taken",
        "orders.order.cancel@1",
        "src/modules/orders/actions/cancel-order.action.ts",
      ],
      [
        "probe_path_taken",
        "HealthController",
        "src/modules/orders/raw/HealthController.controller.ts",
      ],
    ]);
    expect(errors[0]?.message).toContain("GET /readyz of orders.order.cancel@1");
    expect(errors[0]?.fix).toContain("move the route to another path");
  });

  it("passes routes elsewhere, and checks nothing for a service that does not own the probes", () => {
    expect(checkProbePaths({ ...owner, classes: COMMERCE_IR.classes }, built)).toEqual([]);
    const { probes: _owned, ...notOwner } = owner;
    expect(checkProbePaths(notOwner, onProbe)).toEqual([]);
  });
});
