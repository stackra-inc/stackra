/**
 * Stackra file contract:
 * Purpose: unit tests of `tunnelHostsOf` and the root schema's `providers.cloudflare.tunnels` (STA-3856): a hostname is
 *          read with its zone, tunnel, ids, service and origin settings in the environments it lists and skipped in
 *          the others; a `ref:` zone leaves its id for the run to resolve; the schema refuses a hostname under no
 *          declared zone, one routed by two tunnels, a bad tunnel id and an origin setting Runway never writes; and
 *          the `managed-by` mark is written and read back.
 * Boundary: test only; runways are built through `parseRunway`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3856.
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { dnsMarkOf } from "#core/functions/dns-mark-of.function";
import { dnsOwnerOf } from "#core/functions/dns-owner-of.function";
import { parseRunway } from "#core/functions/parse-runway.function";
import { tunnelHostsOf } from "#core/functions/tunnel-hosts-of.function";

import {
  ACCOUNT_ID,
  ID_STAGING,
  TUNNEL_ID,
  ZONE_ID,
  tunnelRunway,
} from "#core/functions/__tests__/fixtures/tunnel-runway.fixture";

/** A cloudflare block with one tunnel `id` routing `hostnames`. */
const tunnel = (hostnames: unknown[], id = TUNNEL_ID) => ({
  zones: { "figentra.com": ZONE_ID },
  tunnels: { "ops-figentra": { id, hostnames } },
});

/** A root runway whose cloudflare block is `cloudflare`. */
const root = (cloudflare: Record<string, unknown>) => () =>
  parseRunway("root", {
    version: 3,
    project: "figentra",
    environments: { staging: {} },
    providers: { cloudflare },
  });

describe("tunnelHostsOf", () => {
  it("reads the staging hostname with its zone, tunnel, ids and origin settings", () => {
    expect(tunnelHostsOf(tunnelRunway(), "staging")).toEqual([
      {
        hostname: "id.staging.figentra.com",
        zone: "figentra.com",
        zoneId: ZONE_ID,
        tunnel: "ops-figentra",
        tunnelId: TUNNEL_ID,
        accountId: ACCOUNT_ID,
        service: "http://zitadel:8080",
        originRequest: { http2Origin: true },
      },
    ]);
  });

  it("skips a hostname in an environment it does not list, and keeps one that lists none everywhere", () => {
    const everywhere = { hostname: "status.figentra.com", service: "http://kuma:3001" };
    expect(tunnelHostsOf(tunnelRunway([ID_STAGING, everywhere]), "production")).toEqual([
      expect.objectContaining({ hostname: "status.figentra.com" }),
    ]);
  });

  it("leaves a ref: zone's id for the run to resolve", () => {
    const [host] = tunnelHostsOf(
      tunnelRunway([ID_STAGING], "ref:cloudflare.zones.figentraCom"),
      "staging",
    );
    expect(host?.zoneId).toBeUndefined();
    expect(host?.zone).toBe("figentra.com");
  });
});

describe("providers.cloudflare.tunnels", () => {
  it("refuses a hostname under no declared zone", () => {
    expect(root(tunnel([{ hostname: "id.example.org", service: "http://zitadel:8080" }]))).toThrow(
      "id.example.org is under no zone in providers.cloudflare.zones",
    );
  });

  it("refuses a hostname two tunnels route", () => {
    expect(
      root({
        zones: { "figentra.com": ZONE_ID },
        tunnels: {
          "ops-figentra": { id: TUNNEL_ID, hostnames: [ID_STAGING] },
          "ops-backup": { id: "00000000-0000-4000-8000-000000000000", hostnames: [ID_STAGING] },
        },
      }),
    ).toThrow("id.staging.figentra.com is already a hostname of the tunnel ops-figentra");
  });

  it("refuses a tunnel id that is no UUID, a service with no scheme and an origin setting Runway never writes", () => {
    expect(root(tunnel([ID_STAGING], "ops-figentra"))).toThrow(RunwayInvalidError);
    expect(root(tunnel([{ ...ID_STAGING, service: "zitadel:8080" }]))).toThrow(
      "Expected an origin URL",
    );
    expect(root(tunnel([{ ...ID_STAGING, originRequest: { caPool: "/etc/ca.pem" } }]))).toThrow(
      RunwayInvalidError,
    );
  });
});

describe("the managed-by mark", () => {
  it("is written per project and environment and read back, after a person's note too", () => {
    expect(dnsMarkOf("figentra", "staging")).toBe("managed-by: runway figentra/staging");
    expect(dnsOwnerOf("managed-by: runway figentra/staging")).toBe("figentra/staging");
    expect(dnsOwnerOf("ZITADEL login | managed-by: runway figentra/staging")).toBe(
      "figentra/staging",
    );
    expect(dnsOwnerOf("set by hand")).toBeUndefined();
    expect(dnsOwnerOf(undefined)).toBeUndefined();
  });
});
