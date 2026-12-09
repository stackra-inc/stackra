/**
 * Stackra file contract:
 * Purpose: unit tests of `emitSeeders`, the seed list the boot of `stackra dev` imports (V7): it registers the factory
 *          pairs and exports every seeder as a `SeederEntry`, the hosted packages' first, then the service's own in
 *          module-dependency order, the same rows the seed entry of `stackra db seed` prints; no file for a service
 *          without a seeder, without a database or without `@stackra/app`, nor for a package.
 * Boundary: test only; runs on the IR fixtures.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0190; STA-1709; STA-2061; the loop 1 amendment of 2026-12-04
 *                     (A7, V7).
 */
import { describe, expect, it } from "@stackra/testing";

import { emitRuntimeEntries } from "#core/functions/emit-runtime-entries.function";
import { emitSeeders } from "#core/functions/emit-seeders.function";
import type { DeclaredClass } from "#core/types/declared-class.type";
import type { MemberIR } from "#core/types/member-ir.type";
import { COMMERCE_IR } from "#core/__tests__/fixtures/commerce-ir.fixture";
import { LOYALTY_KIT_IR } from "#core/__tests__/fixtures/loyalty-kit-ir.fixture";

/** A seeder of `module` for `profile`. */
function seeder(name: string, module: string, profile: string): DeclaredClass {
  return {
    name,
    kind: "seeder",
    module,
    file: `src/modules/${module}/database/seeders/${profile}.seeder.ts`,
    importPath: `#modules/${module}/database/seeders/${profile}.seeder`,
    options: {},
    deps: [],
    facets: [],
    methods: ["run"],
    refusals: [],
    statics: {},
    traits: [],
  };
}

/** A hosted package with one demo seeder, whose module depends on nothing. */
const KIT: MemberIR["dependencies"][number] = {
  package: "@acme/kit",
  manifest: {
    member: "kit",
    kind: "package",
    modules: [{ key: "kit", class: "KitModule", exports: [], dependsOn: [] }],
    seeders: [{ key: "kit.minimal", module: "kit", profile: "minimal", class: "KitMinimalSeeder" }],
  } as unknown as MemberIR["dependencies"][number]["manifest"],
};

/**
 * The packages a real service declares: the container, which gives it a root module and so a seed entry (`rootModuleOf`,
 * STA-1605). The hand-built fixture lists none, which counts as the container until a test lists any.
 */
const SERVICE_PACKAGES = [...(COMMERCE_IR.packages ?? []), "@stackra/container"];

/** The commerce service with `@stackra/app`, its database and an orders seeder. */
const SEEDED: MemberIR = {
  ...COMMERCE_IR,
  packages: [...SERVICE_PACKAGES, "@stackra/app"],
  classes: [...COMMERCE_IR.classes, seeder("OrdersMinimalSeeder", "orders", "minimal")],
};

describe("emitSeeders", () => {
  it("exports every seeder as a SeederEntry, the hosted packages' first", () => {
    const list = emitSeeders({ ...SEEDED, dependencies: [...SEEDED.dependencies, KIT] }) ?? "";
    expect(list).toContain('import type { SeederEntry } from "@stackra/database/node";');
    expect(list).toContain('import { KitMinimalSeeder } from "@acme/kit/testing";');
    expect(list).toContain(
      'import { OrdersMinimalSeeder } from "#modules/orders/database/seeders/minimal.seeder";',
    );
    expect(list).toContain(
      [
        "export const seeders: readonly SeederEntry[] = [",
        '  { key: "kit.minimal", module: "kit", profile: "minimal", type: KitMinimalSeeder },',
        '  { key: "orders.minimal", module: "orders", profile: "minimal", type: OrdersMinimalSeeder },',
        "];",
      ].join("\n"),
    );
    // No factory pair here, so nothing to register.
    expect(list).not.toContain("registerModelPartners");
  });

  it("prints the same rows as the seed entry of stackra db seed, which passes seed: false", () => {
    const list = emitSeeders(SEEDED) ?? "";
    const entry =
      emitRuntimeEntries(SEEDED, [".stackra/gen/boot.ts"]).find(
        (file) => file.path === ".stackra/entry/seed.ts",
      )?.content ?? "";
    const row =
      '{ key: "orders.minimal", module: "orders", profile: "minimal", type: OrdersMinimalSeeder },';
    expect(list).toContain(`  ${row}`);
    expect(entry).toContain(`      ${row}`);
    expect(entry).toContain(
      "await boot(container, { signal: shutdown.signal, url: directDatabaseUrl(), relay: false, seed: false });",
    );
  });

  it("writes none without a seeder, without @stackra/app, or for a package", () => {
    expect(
      emitSeeders({ ...COMMERCE_IR, packages: [...SERVICE_PACKAGES, "@stackra/app"] }),
    ).toBeUndefined();
    const withoutApp = { ...SEEDED, packages: SERVICE_PACKAGES };
    expect(emitSeeders(withoutApp)).toBeUndefined();
    // Where boot does not seed, the seed entry keeps its old call: boot takes no `seed` option there.
    expect(
      emitRuntimeEntries(withoutApp, [".stackra/gen/boot.ts"]).find(
        (file) => file.path === ".stackra/entry/seed.ts",
      )?.content,
    ).toContain("relay: false });");
    expect(emitSeeders(LOYALTY_KIT_IR)).toBeUndefined();
  });
});
