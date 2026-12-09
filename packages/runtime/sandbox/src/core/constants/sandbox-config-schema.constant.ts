/**
 * Stackra file contract:
 * Purpose: `SANDBOX_CONFIG_SCHEMA`, the zod schema this package ships for `SandboxConfig` (exported as
 *          `SandboxConfig$`): which drivers run the container sandboxes and the egress gateway, each provider's
 *          settings, and the gateway's floor and limits.
 * Boundary: the stand-in for what gen writes for this package. Every field has a default, so `.parse({})` gives the
 *           full defaults; they equal `SandboxOptions`' initializers (tested). Deploy-time values only: the size
 *           classes, the allow-lists and the plan caps are settings rows and plan data (ADR 0543 decision 6), never
 *           config. The Daytona API key (`SANDBOX_DAYTONA_API_KEY`) and the egress proxy's token key
 *           (`SANDBOX_EGRESS_TOKEN_KEY`) are secrets, empty when unset.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26: a package ships its own `X$`); ADR 0173 (no secret values in config);
 *                     ADR 0543 (decisions 3, 4 and 6); ADR 0260 (amendment 2026-12-09, STA-3923: `daytona.timeout`).
 */
import { Duration } from "@stackra/contracts";
import { isOutboundTimeout } from "@stackra/transport";
import { z } from "zod";

import { EGRESS_AUDIT_SINK_DRIVERS } from "#core/constants/egress-audit-sink-drivers.constant";
import { EGRESS_CREDENTIAL_SOURCE_DRIVERS } from "#core/constants/egress-credential-source-drivers.constant";
import { EGRESS_POLICY_SOURCE_DRIVERS } from "#core/constants/egress-policy-source-drivers.constant";
import { SANDBOX_FETCH_PROXY_DRIVERS } from "#core/constants/sandbox-fetch-proxy-drivers.constant";
import { SANDBOX_HOST_DRIVERS } from "#core/constants/sandbox-host-drivers.constant";

/** The `docker` driver's defaults. */
const DOCKER = { binary: "docker", network: "stackra-sandbox-egress", workdir: "/workspace" };

/** The `daytona` driver's defaults; a control call (create, find, delete, files) gets 30 seconds, creating being slow. */
const DAYTONA = {
  apiUrl: "https://app.daytona.io/api",
  egressCidr: "",
  timeout: Duration.seconds(30),
};

/** The `cloudflare_containers` driver's defaults. */
const CLOUDFLARE = {
  binding: "SANDBOX",
  snapshotBucket: "SANDBOX_SNAPSHOTS",
  workdir: "/workspace",
  previewHostname: "",
};

/** The egress gateway's defaults. */
const EGRESS = { floorHosts: [] as string[], maxResponseBytes: 10_485_760, timeoutMs: 30_000 };

/** A Worker binding name, as wrangler accepts it. */
const BINDING = z.string().regex(/^[A-Z][A-Z0-9_]*$/);

/** The shipped `SandboxConfig$`. */
export const SANDBOX_CONFIG_SCHEMA = z.object({
  host: z.enum(SANDBOX_HOST_DRIVERS).default("none"),
  fetchProxy: z.enum(SANDBOX_FETCH_PROXY_DRIVERS).default("egress_gateway"),
  policies: z.enum(EGRESS_POLICY_SOURCE_DRIVERS).default("memory"),
  credentials: z.enum(EGRESS_CREDENTIAL_SOURCE_DRIVERS).default("none"),
  audit: z.enum(EGRESS_AUDIT_SINK_DRIVERS).default("log"),
  egressTokenKey: z.string().default(""),
  daytonaApiKey: z.string().default(""),
  docker: z
    .object({
      binary: z.string().min(1).default(DOCKER.binary),
      network: z.string().min(1).default(DOCKER.network),
      workdir: z.string().startsWith("/").default(DOCKER.workdir),
    })
    .default(() => ({ ...DOCKER })),
  daytona: z
    .object({
      apiUrl: z.url({ protocol: /^https$/ }).default(DAYTONA.apiUrl),
      egressCidr: z.string().default(DAYTONA.egressCidr),
      timeout: z
        .custom<Duration>(isOutboundTimeout, {
          message: "daytona.timeout is a Duration above zero, at most 5 minutes",
        })
        .default(DAYTONA.timeout),
    })
    .default(() => ({ ...DAYTONA })),
  cloudflare: z
    .object({
      binding: BINDING.default(CLOUDFLARE.binding),
      snapshotBucket: BINDING.default(CLOUDFLARE.snapshotBucket),
      workdir: z.string().startsWith("/").default(CLOUDFLARE.workdir),
      previewHostname: z.string().default(CLOUDFLARE.previewHostname),
    })
    .default(() => ({ ...CLOUDFLARE })),
  egress: z
    .object({
      floorHosts: z.array(z.string().min(1)).default(() => []),
      maxResponseBytes: z.number().int().positive().default(EGRESS.maxResponseBytes),
      timeoutMs: z.number().int().positive().default(EGRESS.timeoutMs),
    })
    .default(() => ({ ...EGRESS, floorHosts: [] })),
});
