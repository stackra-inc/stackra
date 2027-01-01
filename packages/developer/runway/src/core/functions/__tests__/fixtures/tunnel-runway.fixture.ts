/**
 * Stackra file contract:
 * Purpose: the `runway dns` fixtures (STA-3856): the real case of 9 Dec 2026, `id.staging.figentra.com` routed
 *          through the remotely managed tunnel `ops-figentra` to the ZITADEL container over HTTP/2, as a parsed root
 *          runway, with the ids of the account, the zone and the tunnel, and the tunnel's configuration before
 *          Runway touches it (another team's rule, then the catch-all).
 * Boundary: test data only; the ids identify, they grant nothing, and no test sends them to Cloudflare.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3856.
 */
import { parseRunway } from "#core/functions/parse-runway.function";
import type { RootRunway } from "#core/types/root-runway.type";
import type { TunnelConfig } from "#core/types/tunnel-config.type";

/** The Figentra Cloudflare account. */
export const ACCOUNT_ID = "d861f9ac9df28b7f0b1298cc0c89bc9d";

/** The figentra.com zone. */
export const ZONE_ID = "c096e36a7cf9d69ff21a812025c9ad6a";

/** The `ops-figentra` tunnel. */
export const TUNNEL_ID = "61de042f-686a-45b6-a33d-eff2722803ab";

/** The CNAME target of every hostname of the tunnel. */
export const TUNNEL_TARGET = `${TUNNEL_ID}.cfargotunnel.com`;

/** The ZITADEL hostname in staging, as runway.yaml declares it. */
export const ID_STAGING = {
  hostname: "id.staging.figentra.com",
  service: "http://zitadel:8080",
  environments: ["staging"],
  originRequest: { http2Origin: true },
};

/**
 * The root runway with `hostnames` on `ops-figentra`.
 *
 * @example
 * tunnelRunway().providers?.cloudflare?.tunnels?.["ops-figentra"]?.id; // TUNNEL_ID
 */
export function tunnelRunway(
  hostnames: readonly Record<string, unknown>[] = [ID_STAGING],
  zone: unknown = ZONE_ID,
): RootRunway {
  return parseRunway("root", {
    version: 3,
    project: "figentra",
    environments: { staging: {}, production: {} },
    providers: {
      cloudflare: {
        accountId: ACCOUNT_ID,
        zones: { "figentra.com": zone },
        tunnels: { "ops-figentra": { id: TUNNEL_ID, hostnames } },
      },
    },
  });
}

/** The tunnel's configuration before Runway: another hostname's rule, then the catch-all, and a global setting. */
export function opsTunnelConfig(): TunnelConfig {
  return {
    source: "cloudflare",
    config: {
      originRequest: { connectTimeout: 30 },
      ingress: [
        { hostname: "vault.figentra.com", service: "http://infisical:8080" },
        { service: "http_status:404" },
      ],
    },
  };
}
