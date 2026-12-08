/**
 * Stackra file contract:
 * Purpose: unit tests of `hasRealDriver`: a service with no driver of the port, or only the shipped `memory` one, has
 *          none; one with its own driver of the port, or a hosted package's non-`memory` candidate, has one; an abstract
 *          driver counts for nothing; a hosted table a config picks (`selectedBy`) counts for nothing, whatever its
 *          candidates (ADR 0541); and a driver of another port never answers for this one.
 * Boundary: test only; runs on the commerce IR fixture.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0263; ADR 0353 (decision 1); STA-2807; STA-3545; ADR 0541.
 */
import { describe, expect, it } from "@stackra/testing";

import { COMMERCE_IR } from "#core/__tests__/fixtures/commerce-ir.fixture";
import { hasRealDriver } from "#core/functions/has-real-driver.function";
import type { DeclaredClass } from "#core/types/declared-class.type";
import type { MemberIR } from "#core/types/member-ir.type";

/** A hosted manifest whose `port` table has `candidate`. */
const hostedWith = (port: string, candidate: string): MemberIR["dependencies"][number] => ({
  package: "@acme/registry",
  manifest: {
    member: "registry",
    package: "@acme/registry",
    version: "0.0.0",
    drivers: [
      {
        port,
        key: `tenancy.${port}`,
        candidates: [candidate],
        classes: { [candidate]: { class: `${port}Driver`, from: "@acme/registry" } },
      },
    ],
  } as unknown as MemberIR["dependencies"][number]["manifest"],
});

/** An own driver of `port`, abstract or not. */
const ownDriver = (port: string, abstract: boolean): DeclaredClass =>
  ({
    name: `Registry${port}Driver`,
    kind: "driver",
    file: "src/drivers/registry.driver.ts",
    options: {},
    traits: [],
    abstract,
    partner: { name: port, from: "@stackra/tenancy" },
  }) as unknown as DeclaredClass;

describe(hasRealDriver, () => {
  it.each(["TenantPlacement", "TenantStanding"])(
    "finds no %s driver with none, only the memory one, or an abstract one",
    (port) => {
      expect(hasRealDriver(COMMERCE_IR, port)).toBe(false);
      expect(
        hasRealDriver({ ...COMMERCE_IR, dependencies: [hostedWith(port, "memory")] }, port),
      ).toBe(false);
      expect(
        hasRealDriver(
          { ...COMMERCE_IR, classes: [...COMMERCE_IR.classes, ownDriver(port, true)] },
          port,
        ),
      ).toBe(false);
    },
  );

  it.each(["TenantPlacement", "TenantStanding"])(
    "finds an own %s driver or a hosted non-memory candidate",
    (port) => {
      expect(
        hasRealDriver({ ...COMMERCE_IR, dependencies: [hostedWith(port, "registry")] }, port),
      ).toBe(true);
      expect(
        hasRealDriver(
          { ...COMMERCE_IR, classes: [...COMMERCE_IR.classes, ownDriver(port, false)] },
          port,
        ),
      ).toBe(true);
    },
  );

  it.each(["TenantPlacement", "TenantStanding"])(
    "finds no %s driver in a hosted table a config picks, even with a postgres candidate (ADR 0541)",
    (port) => {
      const hosted = hostedWith(port, "postgres");
      const [table] = (hosted.manifest.drivers ?? []) as readonly Record<string, unknown>[];
      const picked: MemberIR = {
        ...COMMERCE_IR,
        dependencies: [
          {
            ...hosted,
            manifest: {
              ...hosted.manifest,
              drivers: [{ ...table, selectedBy: `config:tenancy.tenant_stores.${port}` }],
            } as unknown as MemberIR["dependencies"][number]["manifest"],
          },
        ],
      };
      expect(hasRealDriver(picked, port)).toBe(false);
    },
  );

  it("never answers for another port", () => {
    const placed: MemberIR = {
      ...COMMERCE_IR,
      dependencies: [hostedWith("TenantPlacement", "registry")],
    };
    expect(hasRealDriver(placed, "TenantStanding")).toBe(false);
  });
});
