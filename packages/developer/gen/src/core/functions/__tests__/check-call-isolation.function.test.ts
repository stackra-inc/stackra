/**
 * Stackra file contract:
 * Purpose: unit tests of `checkCallIsolation`: a service that owns tenant rows (own or hosted) with no `CallIsolation`
 *          driver gets `call_isolation_missing`; a declared package's `actions.CallIsolation` table or an own driver
 *          clears it; a service without owned rows, and a package, get nothing; `generateMember` reports it as a
 *          staged warning unless strict.
 * Boundary: test only; runs on the commerce IR fixture.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0239 (decision 1); ADR 0495; STA-2807.
 */
import { describe, expect, it } from "@stackra/testing";

import { COMMERCE_IR } from "#core/__tests__/fixtures/commerce-ir.fixture";
import { STAGED_REFUSAL_CODES } from "#core/constants/staged-refusal-codes.constant";
import { checkCallIsolation } from "#core/functions/check-call-isolation.function";
import type { DeclaredClass } from "#core/types/declared-class.type";
import type { MemberIR } from "#core/types/member-ir.type";

/** The fixture with each model `Model.with(BelongsToTenant)`. */
const OWNING: MemberIR = {
  ...COMMERCE_IR,
  classes: COMMERCE_IR.classes.map((declared): DeclaredClass =>
    declared.kind === "model"
      ? { ...declared, traits: [...declared.traits, { name: "BelongsToTenant", args: [] }] }
      : declared,
  ),
};

/** The tenancy manifest's CallIsolation table, as `@stackra/tenancy` ships it. */
const TENANCY: MemberIR["dependencies"][number] = {
  package: "@stackra/tenancy",
  manifest: {
    member: "tenancy",
    package: "@stackra/tenancy",
    version: "0.20.0",
    drivers: [
      {
        port: "CallIsolation",
        key: "actions.CallIsolation",
        candidates: ["call_isolation"],
        classes: {
          call_isolation: { class: "CallIsolationDriver", from: "@stackra/tenancy/node" },
        },
      },
    ],
  } as unknown as MemberIR["dependencies"][number]["manifest"],
};

const codes = (ir: MemberIR): string[] => checkCallIsolation(ir).map((error) => error.code);

describe("checkCallIsolation", () => {
  it("reports a service that owns tenant rows with no CallIsolation driver", () => {
    const [error] = checkCallIsolation(OWNING);
    expect(error?.code).toBe("call_isolation_missing");
    expect(error?.subject).toBe(OWNING.package);
    expect(error?.fix).toContain("@stackra/tenancy");
  });

  it("reports a service whose only owned rows are a hosted package's", () => {
    const hosted: MemberIR = {
      ...COMMERCE_IR,
      dependencies: [
        {
          package: "@acme/tickets",
          manifest: {
            member: "tickets",
            package: "@acme/tickets",
            version: "0.1.0",
            models: [{ name: "Ticket", traits: ["BelongsToTenantOrPlatform"] }],
          } as unknown as MemberIR["dependencies"][number]["manifest"],
        },
      ],
    };
    expect(codes(hosted)).toEqual(["call_isolation_missing"]);
    expect(codes({ ...hosted, dependencies: [...hosted.dependencies, TENANCY] })).toEqual([]);
  });

  it("passes when a declared package ships the driver, or the service has its own", () => {
    expect(codes({ ...OWNING, dependencies: [TENANCY] })).toEqual([]);
    const model = OWNING.classes.find((declared) => declared.kind === "model");
    if (model === undefined) throw new Error("the fixture declares a model");
    const driver = {
      ...model,
      name: "LocalCallIsolationDriver",
      kind: "driver",
      traits: [],
      partner: { name: "CallIsolation", from: "@stackra/actions/contracts" },
    } as unknown as DeclaredClass;
    expect(codes({ ...OWNING, classes: [...OWNING.classes, driver] })).toEqual([]);
    // An abstract base is no driver to bind.
    expect(
      codes({
        ...OWNING,
        classes: [...OWNING.classes, { ...driver, abstract: true } as DeclaredClass],
      }),
    ).toEqual(["call_isolation_missing"]);
  });

  it("reports nothing for a service without owned rows, nor for a package", () => {
    expect(codes(COMMERCE_IR)).toEqual([]);
    expect(codes({ ...OWNING, layout: "package" })).toEqual([]);
  });

  it("is staged: a warning until gen runs strict", () => {
    expect(STAGED_REFUSAL_CODES.has("call_isolation_missing")).toBe(true);
  });
});
