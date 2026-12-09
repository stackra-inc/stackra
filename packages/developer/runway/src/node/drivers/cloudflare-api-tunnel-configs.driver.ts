/**
 * Stackra file contract:
 * Purpose: `CloudflareApiTunnelConfigsDriver`, the `cloudflare-api` driver of the `TunnelConfigs` port (STA-3856):
 *          reads a tunnel's configuration (`GET /accounts/<account>/cfd_tunnel/<id>/configurations`) and replaces it
 *          (`PUT` with `{ config }`), so `runway dns` can add, replace or remove its own hostnames' ingress rules.
 * Boundary: the API token is read from the job's environment by NAME (`CLOUDFLARE_API_TOKEN_READ` for a read when set,
 *           else `CLOUDFLARE_API_TOKEN`; a write always takes `CLOUDFLARE_API_TOKEN`) and goes only into the request
 *           header, never a log, a return value or an error. A configuration the API answers without a `source` is
 *           read as `cloudflare` only when it carries a `config`; one with none is a tunnel never configured remotely,
 *           answered as an empty remote configuration. Agents and tests never point it at a real account (ADR 0352
 *           decision 6): tests replace `fetch`.
 * Runtime: node
 * Governing contract: STA-3856; ADR 0173 (secrets by name); ADR 0352 (decision 6).
 */
import { Driver } from "@stackra/container";

import { TunnelConfigs } from "#core/ports/tunnel-configs.port";
import type { TunnelConfig } from "#core/types/tunnel-config.type";
import { requestJson } from "#node/functions/request-json.function";
import { secretOf } from "#node/functions/secret-of.function";

/** Cloudflare's API root. */
const API = "https://api.cloudflare.com/client/v4";

/**
 * Tunnel configurations through Cloudflare's API.
 *
 * @example
 * const tunnels = new CloudflareApiTunnelConfigsDriver();
 * const { config } = await tunnels.read(accountId, "61de042f-686a-45b6-a33d-eff2722803ab");
 * config.ingress?.at(-1); // { service: "http_status:404" }
 */
export class CloudflareApiTunnelConfigsDriver extends Driver(TunnelConfigs) {
  /** The driver's name. */
  readonly driver: string = "cloudflare-api";

  /** The job's environment; a test replaces it. */
  env: Readonly<Record<string, string | undefined>> = process.env;

  /** `fetch`; a test replaces it. */
  fetch: typeof fetch = globalThis.fetch;

  /** The tunnel's configuration and who manages it. */
  override async read(accountId: string, tunnelId: string): Promise<TunnelConfig> {
    const { body } = await requestJson(this.fetch, {
      what: `Tunnel: read the configuration of ${tunnelId}`,
      method: "GET",
      url: this.url(accountId, tunnelId),
      headers: this.headers("read"),
    });
    const result = (body["result"] ?? {}) as { source?: unknown; config?: unknown };
    const config =
      typeof result.config === "object" && result.config !== null
        ? (result.config as TunnelConfig["config"])
        : {};
    return {
      source:
        typeof result.source === "string" && result.source !== "" ? result.source : "cloudflare",
      config,
    };
  }

  /** Replaces the tunnel's configuration. */
  override async write(
    accountId: string,
    tunnelId: string,
    config: TunnelConfig["config"],
  ): Promise<void> {
    await requestJson(this.fetch, {
      what: `Tunnel: write the configuration of ${tunnelId}`,
      method: "PUT",
      url: this.url(accountId, tunnelId),
      headers: this.headers("write"),
      body: { config },
    });
  }

  /** The configuration's URL. */
  private url(accountId: string, tunnelId: string): string {
    return `${API}/accounts/${encodeURIComponent(accountId)}/cfd_tunnel/${encodeURIComponent(tunnelId)}/configurations`;
  }

  /** The bearer header: a read prefers the read-only token. */
  private headers(use: "read" | "write"): Record<string, string> {
    const read = this.env["CLOUDFLARE_API_TOKEN_READ"];
    const token =
      use === "read" && read !== undefined && read !== ""
        ? read
        : secretOf(this.env, "CLOUDFLARE_API_TOKEN");
    return { authorization: `Bearer ${token}` };
  }
}
