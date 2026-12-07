/**
 * Stackra file contract:
 * Purpose: unit tests of `ServicePrincipalsOptions`, `ServicePrincipalsConfig` and `SERVICE_PRINCIPALS_CONFIG_SCHEMA`:
 *          the shape is registered with the shipped schema and its initializer equals the shipped default (no
 *          principal); a row takes a subject, a `svc_` id, a `<product>.<member>` key and an optional tenant; a malformed
 *          id, key, tenant or subject is refused; and a subject listed twice is refused.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0294 (decision 26); ADR 0209 (decision 3); STA-3565.
 */
import { buildConfig } from "@stackra/config";
import { describe, expect, it } from "@stackra/testing";
import { Schema, schemaOf } from "@stackra/validation";

import { ServicePrincipalsConfig } from "#config/service-principals.config";
import { SERVICE_PRINCIPALS_CONFIG_SCHEMA } from "#core/constants/service-principals-config-schema.constant";
import { ServicePrincipalsOptions } from "#core/schemas/service-principals-options.schema";

const ROW = {
  subject: "312909075212468632",
  id: "svc_01j9z3k4m5n6p7q8r9s0t1v2w5",
  key: "pay.payments",
};

describe("ServicePrincipalsOptions", () => {
  it("is a shape registered with the shipped schema, with an equal, empty default", () => {
    expect(new ServicePrincipalsOptions()).toBeInstanceOf(Schema);
    expect(schemaOf(ServicePrincipalsOptions)).toBe(SERVICE_PRINCIPALS_CONFIG_SCHEMA);
    expect({ ...new ServicePrincipalsOptions() }).toEqual(
      SERVICE_PRINCIPALS_CONFIG_SCHEMA.parse({}),
    );
    expect(buildConfig(ServicePrincipalsConfig).principals).toEqual([]);
  });

  it("takes rows with a subject, an id, a key and an optional tenant", () => {
    const scoped = {
      ...ROW,
      subject: "312909075212468633",
      scopeId: "scp_01j9z3k4m5n6p7q8r9s0t1v2wa",
    };
    expect(SERVICE_PRINCIPALS_CONFIG_SCHEMA.parse({ principals: [ROW, scoped] })).toEqual({
      principals: [ROW, scoped],
    });
  });

  it("refuses a malformed id, key, tenant or subject", () => {
    for (const row of [
      { ...ROW, id: "svc_ship.shipping" },
      { ...ROW, id: "usr_01j9z3k4m5n6p7q8r9s0t1v2w5" },
      { ...ROW, key: "payments" },
      { ...ROW, key: "Pay.Payments" },
      { ...ROW, scopeId: "tenant-1" },
      { ...ROW, subject: "" },
      { ...ROW, subject: "312 909" },
    ])
      expect(SERVICE_PRINCIPALS_CONFIG_SCHEMA.safeParse({ principals: [row] }).success).toBe(false);
  });

  it("refuses a subject listed twice", () => {
    const twice = { ...ROW, id: "svc_01j9z3k4m5n6p7q8r9s0t1v2w6", key: "ship.shipping" };
    expect(SERVICE_PRINCIPALS_CONFIG_SCHEMA.safeParse({ principals: [ROW, twice] }).success).toBe(
      false,
    );
  });
});
