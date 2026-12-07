/**
 * Stackra file contract:
 * Purpose: unit tests of `ConfigServicePrincipalsDriver`: it is the `ServicePrincipals` port; it finds a configured
 *          principal by its subject, with its tenant when it has one and never its subject; it knows no other subject;
 *          an empty list (the default) refuses every subject; and what it answers cannot change the list.
 * Boundary: test only; the configuration is built from values here, as runway's layer would set it.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0209 (decision 3); STA-3565.
 */
import { buildConfig } from "@stackra/config";
import { describe, expect, it } from "@stackra/testing";

import { ServicePrincipalsConfig } from "#config/service-principals.config";
import { ServicePrincipals } from "#contracts/index";
import { ConfigServicePrincipalsDriver } from "#core/drivers/config-service-principals.driver";
import type { ConfiguredServicePrincipal } from "#core/types/configured-service-principal.type";

const PAY = {
  subject: "312909075212468632",
  id: "svc_01j9z3k4m5n6p7q8r9s0t1v2w5",
  key: "pay.payments",
} as const;
const SHIP = {
  subject: "312909075212468633",
  id: "svc_01j9z3k4m5n6p7q8r9s0t1v2w6",
  key: "ship.shipping",
  scopeId: "scp_01j9z3k4m5n6p7q8r9s0t1v2wa",
} as const;

/** A driver over `principals`, built through the configuration as a service builds it. */
const driverOf = (principals: ConfiguredServicePrincipal[] = [PAY, SHIP]) =>
  new ConfigServicePrincipalsDriver(
    buildConfig(ServicePrincipalsConfig, { values: { principals } }),
  );

describe(ConfigServicePrincipalsDriver, () => {
  it("is the ServicePrincipals port", () => {
    expect(driverOf()).toBeInstanceOf(ServicePrincipals);
  });

  it("finds a configured principal by subject, with its tenant when it has one, and no other", async () => {
    const principals = driverOf();
    expect(await principals.bySubject(PAY.subject)).toEqual({ id: PAY.id, key: PAY.key });
    expect(await principals.bySubject(SHIP.subject)).toEqual({
      id: SHIP.id,
      key: SHIP.key,
      scopeId: SHIP.scopeId,
    });
    expect(await principals.bySubject("312909075212468699")).toBeUndefined();
  });

  it("refuses every subject with the default, empty list", async () => {
    const principals = new ConfigServicePrincipalsDriver(buildConfig(ServicePrincipalsConfig));
    expect(await principals.bySubject(PAY.subject)).toBeUndefined();
  });

  it("answers a principal no caller can change", async () => {
    const principals = driverOf();
    const found = await principals.bySubject(PAY.subject);
    expect(Object.isFrozen(found)).toBe(true);
    expect(await principals.bySubject(PAY.subject)).toEqual({ id: PAY.id, key: PAY.key });
  });
});
