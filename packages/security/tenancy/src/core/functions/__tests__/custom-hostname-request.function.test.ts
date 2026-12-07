/**
 * Stackra file contract:
 * Purpose: unit tests of `customHostnameRequest`: create carries a TXT-validated DV certificate, TLS 1.2 by default
 *          and the scope id as custom metadata; get and delete address the hostname by id; a bad hostname, empty
 *          scope or malformed id is refused with `CustomHostnameInvalidError` naming each field in order (STA-3549).
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0276 (decisions 4 and 8), ADR 0437 (decision 10); STA-3549.
 */
import { describe, expect, it } from "@stackra/testing";

import { CustomHostnameInvalidError } from "#core/errors/custom-hostname-invalid.error";
import { customHostnameRequest } from "#core/functions/custom-hostname-request.function";

/** The field errors `run` throws, or a failure when it throws nothing else. */
function fieldErrorsOf(run: () => unknown): Readonly<Record<string, string>> {
  try {
    run();
  } catch (error) {
    if (error instanceof CustomHostnameInvalidError) return error.fieldErrors ?? {};
    throw error;
  }
  throw new Error("expected CustomHostnameInvalidError");
}

describe("customHostnameRequest", () => {
  it("creates a hostname for a scope", () => {
    expect(
      customHostnameRequest({
        action: "create",
        zoneId: "zone1",
        hostname: "shop.acme.example",
        scopeId: "scp_01J",
      }),
    ).toEqual({
      method: "POST",
      path: "/zones/zone1/custom_hostnames",
      body: {
        hostname: "shop.acme.example",
        ssl: { method: "txt", type: "dv", settings: { min_tls_version: "1.2" } },
        custom_metadata: { scope: "scp_01J" },
      },
    });
  });

  it("takes TLS 1.3 when asked", () => {
    const request = customHostnameRequest({
      action: "create",
      zoneId: "zone1",
      hostname: "shop.acme.example",
      scopeId: "scp_01J",
      minTlsVersion: "1.3",
    });
    expect(request.body).toMatchObject({ ssl: { settings: { min_tls_version: "1.3" } } });
  });

  it("reads and deletes by id", () => {
    expect(
      customHostnameRequest({ action: "get", zoneId: "zone1", customHostnameId: "ch1" }),
    ).toEqual({
      method: "GET",
      path: "/zones/zone1/custom_hostnames/ch1",
    });
    expect(
      customHostnameRequest({ action: "delete", zoneId: "zone1", customHostnameId: "ch1" }),
    ).toEqual({ method: "DELETE", path: "/zones/zone1/custom_hostnames/ch1" });
  });

  it("refuses malformed input, naming each field in order", () => {
    expect(
      Object.keys(
        fieldErrorsOf(() =>
          customHostnameRequest({
            action: "create",
            zoneId: "z/1",
            hostname: "Shop.Acme",
            scopeId: "",
          }),
        ),
      ),
    ).toEqual(["zoneId", "hostname", "scopeId"]);
    expect(
      fieldErrorsOf(() =>
        customHostnameRequest({ action: "delete", zoneId: "zone1", customHostnameId: "../x" }),
      ),
    ).toEqual({ customHostnameId: "invalid_custom_hostname_id" });
    expect(
      Object.keys(
        fieldErrorsOf(() =>
          customHostnameRequest({
            action: "create",
            zoneId: "zone1",
            hostname: `${"a".repeat(250)}.example`,
            scopeId: "scp_01J",
          }),
        ),
      ),
    ).toEqual(["hostname"]);
  });
});
