/**
 * Stackra file contract:
 * Purpose: `CLOUDFLARE_TUNNEL_SCHEMA`, one entry of the root runway's `providers.cloudflare.tunnels` (STA-3856, owner
 *          ruling of 2026-12-09 "yes runway owns dns"): a remotely managed Cloudflare Tunnel by its `id`, and the public
 *          `hostnames` it serves. Each hostname is what `runway dns apply` makes for one environment: a proxied CNAME
 *          `<hostname>` -> `<id>.cfargotunnel.com` in the declared zone the name ends with, and an ingress rule in the
 *          tunnel's remote configuration (`service`, with the few `originRequest` settings a Runway host needs, such as
 *          `http2Origin` for an HTTP/2 origin like ZITADEL), inserted before the tunnel's catch-all rule.
 * Boundary: validation only, no defaults: the keys mirror cloudflared's own ingress keys (`hostname`, `service`,
 *           `originRequest`) so an owner reads them as the dashboard shows them. `environments` limits a hostname to
 *           the environments it lists (absent: every environment `runway dns` runs for). A rule with a `path`, a
 *           catch-all `http_status:` service and every other `originRequest` setting are left to the tunnel's owner:
 *           Runway never writes them. Zone settings (MX, SPF, DKIM, CAA, DNSSEC, the zone itself) are out of scope.
 * Runtime: isomorphic
 * Governing contract: STA-3856 (owner ruling 2026-12-09: Runway owns the DNS records of the hosts it provisions);
 *                     ADR 0519 (Worker hosts stay with wrangler and Runway); ADR 0296.
 */
import { Enum } from "@stackra/contracts";
import { z } from "zod";

import { RunwayEnvironment } from "#core/enums/runway-environment.enum";

/** A full host name in lower case, as `providers.cloudflare.records` names one. */
const HOSTNAME = z
  .string()
  .regex(/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/, "Expected a full host name in lower case");

/** The origin cloudflared forwards to: `http://`, `https://`, `tcp://`, `ssh://` or `rdp://` and an address. */
const SERVICE = z
  .string()
  .regex(
    /^(?:https?|tcp|ssh|rdp):\/\/\S+$/,
    "Expected an origin URL such as http://zitadel:8080 (http, https, tcp, ssh or rdp)",
  );

/** The connection settings to the origin Runway may write; cloudflared's names, every one optional. */
const ORIGIN_REQUEST = z.strictObject({
  /** Speak HTTP/2 to the origin (ZITADEL's gRPC and its console need it). */
  http2Origin: z.boolean().optional(),
  /** Accept the origin's certificate without checking it (an origin with a self-signed certificate). */
  noTLSVerify: z.boolean().optional(),
  /** The server name cloudflared checks the origin's certificate against. */
  originServerName: z.string().min(1).optional(),
  /** The Host header cloudflared sends to the origin. */
  httpHostHeader: z.string().min(1).optional(),
  /** Seconds to wait for the TCP connection to the origin. */
  connectTimeout: z.int().min(1).optional(),
});

/** One public hostname of a tunnel. */
const TUNNEL_HOSTNAME = z.strictObject({
  hostname: HOSTNAME,
  service: SERVICE,
  environments: z
    .array(z.enum(Enum.values(RunwayEnvironment) as [RunwayEnvironment, ...RunwayEnvironment[]]))
    .min(1)
    .optional(),
  originRequest: ORIGIN_REQUEST.optional(),
});

/** One remotely managed tunnel and the hostnames Runway routes through it. */
export const CLOUDFLARE_TUNNEL_SCHEMA = z.strictObject({
  /** The tunnel's id (Cloudflare's UUID), the `<id>.cfargotunnel.com` every hostname's CNAME points at. */
  id: z
    .string()
    .regex(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
      "Expected the tunnel's id, a lower-case UUID",
    ),
  hostnames: z.array(TUNNEL_HOSTNAME).min(1),
});
