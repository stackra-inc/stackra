/**
 * Stackra file contract:
 * Purpose: unit tests of `emitIsolationTest`: a service with an owned model, its own or a hosted package's, and the
 *          database, tenancy and testing packages gets the row-security test over its compiled migrations, with its
 *          global models' tables and the ADR exemptions as platform tables, and never tenancy's registry tables, which
 *          the audit holds to their scope-path rule; otherwise no file.
 * Boundary: test only; runs on the commerce IR fixture.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0239 (decision 1); ADR 0182; ADR 0541 (2026-12-09 amendment).
 */
import { describe, expect, it } from "@stackra/testing";

import { emitIsolationTest } from "#core/functions/emit-isolation-test.function";
import { COMMERCE_IR } from "#core/__tests__/fixtures/commerce-ir.fixture";
import type { MemberIR } from "#core/types/member-ir.type";

const OWNED: MemberIR = {
  ...COMMERCE_IR,
  packages: ["@stackra/database", "@stackra/tenancy", "@stackra/testing"],
  classes: COMMERCE_IR.classes.map((declared) =>
    declared.kind === "model"
      ? { ...declared, traits: [...declared.traits, { name: "BelongsToTenant", args: [] }] }
      : declared,
  ),
};

/** A service with no owned model of its own that hosts one package model with `traits`. */
const hosting = (traits: readonly string[], kind?: string): MemberIR => ({
  ...COMMERCE_IR,
  packages: ["@stackra/database", "@stackra/tenancy", "@stackra/testing"],
  dependencies: [
    {
      package: "@stackra/tenancy",
      manifest: {
        member: "tenancy",
        package: "@stackra/tenancy",
        version: "0.3.0",
        ...(kind === undefined ? {} : { kind }),
        models: [
          {
            key: "tenancy.approval_binding",
            table: "tenancy.approval_bindings",
            publicId: "apb",
            traits,
          },
        ],
      },
    },
  ],
});

describe("emitIsolationTest", () => {
  it("checks every owned table of the compiled migrations", () => {
    const test = emitIsolationTest(OWNED) ?? "";
    expect(test).toContain(
      'import { assertRowSecurity, usePostgres } from "@stackra/database/testing";',
    );
    expect(test).toContain('import { tenantIsolationOptions } from "@stackra/tenancy/testing";');
    expect(test).toContain(
      [
        'const migrationsDirectory = fileURLToPath(new URL("../migrations", import.meta.url));',
        "const postgres = usePostgres({ migrationsDirectory });",
      ].join("\n"),
    );
    expect(test).toContain(
      [
        "    await assertRowSecurity(postgres.database, {",
        "      ...tenantIsolationOptions(),",
        "      migrationsDirectory,",
        "      platform: new Map([",
        '        ["achievements.award_verifications", "ADR 0368 decision 5"],',
        "      ]),",
        "    });",
        "  });",
      ].join("\n"),
    );
    // The audit fails on a gap itself (strict by default), so the test reads back no warnings to print (STA-2808).
    expect(test).not.toContain("warnings");
  });

  it("lists a global model's table as a platform table", () => {
    const withGlobal: MemberIR = {
      ...OWNED,
      classes: [
        ...OWNED.classes,
        ...COMMERCE_IR.classes
          .filter((declared) => declared.kind === "model")
          .slice(0, 1)
          .map((declared) => ({
            ...declared,
            name: "Currency",
            traits: [],
            global: true as const,
          })),
      ],
    };
    expect(emitIsolationTest(withGlobal)).toContain(
      '        ["orders.currencies", "Model.global (ADR 0210)"],',
    );
  });

  it("checks a service whose only owned tables come from a hosted package", () => {
    expect(emitIsolationTest(hosting(["BelongsToTenant"]))).toContain("assertRowSecurity");
    expect(emitIsolationTest(hosting(["BelongsToTenantOrPlatform"]))).toContain(
      "assertRowSecurity",
    );
    expect(emitIsolationTest(hosting([]))).toBeUndefined();
    expect(emitIsolationTest(hosting(["BelongsToTenant"], "app"))).toBeUndefined();
  });

  it("leaves tenancy's registry tables to the audit's scope-path rule, never the platform list", () => {
    // tenancy.tenants and tenancy.placed_tenants are global models of the hosted package; the audit holds them to the
    // ancestor scope_path policy and probes them (ADR 0541, 2026-12-09 amendment), so the test must not exempt them.
    const ir = hosting(["BelongsToTenant"]);
    const withRegistry: MemberIR = {
      ...ir,
      dependencies: ir.dependencies.map((hosted) => ({
        ...hosted,
        manifest: {
          ...hosted.manifest,
          models: [
            ...(hosted.manifest.models ?? []),
            {
              key: "tenancy.tenant",
              table: "tenancy.tenants",
              publicId: "tnt",
              traits: [],
              global: true,
            },
            {
              key: "tenancy.placed_tenant",
              table: "tenancy.placed_tenants",
              publicId: "tpm",
              traits: [],
              global: true,
            },
          ],
        },
      })),
    };
    const test = emitIsolationTest(withRegistry) ?? "";
    expect(test).toContain("assertRowSecurity");
    expect(test).not.toContain("tenancy.tenants");
    expect(test).not.toContain("tenancy.placed_tenants");
  });

  it("writes nothing without an owned model or a needed package", () => {
    expect(emitIsolationTest(COMMERCE_IR)).toBeUndefined();
    expect(
      emitIsolationTest({ ...OWNED, packages: ["@stackra/database", "@stackra/tenancy"] }),
    ).toBeUndefined();
    expect(emitIsolationTest({ ...OWNED, layout: "package" })).toBeUndefined();
  });
});
