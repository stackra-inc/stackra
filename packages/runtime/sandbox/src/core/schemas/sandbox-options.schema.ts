/**
 * Stackra file contract:
 * Purpose: `SandboxOptions`, the shape of `SandboxConfig`: which drivers run the tenant container sandboxes
 *          (`host`), the code step's fetch (`fetchProxy`) and the egress gateway's policy, credential and audit ports;
 *          the `docker`, `daytona` and `cloudflare_containers` drivers' settings; and the gateway's floor and limits.
 * Boundary: a shape class; it registers this package's own schema (`SANDBOX_CONFIG_SCHEMA`) for itself when the module
 *           loads, so `buildConfig(SandboxConfig)` validates with no generated file. Deploy-time values only: which
 *           provider a deployment binds is Runway configuration (ADR 0543 decision 3); size classes, allow-lists and
 *           plan caps are settings rows and plan data (decision 6). The Daytona key is a secret, never a value.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 4, 19 and 26); ADR 0305 (rule 34); ADR 0173; ADR 0543; ADR 0260 (amendment
 *                     2026-12-09, STA-3923: the `daytona.timeout` of the Daytona API calls).
 */
import "#core/types/sandbox-driver-names.type";

import { Secret } from "@stackra/config";
import type { DriverName } from "@stackra/container";
import { Duration } from "@stackra/contracts";
import { Field, registerSchemas, Schema } from "@stackra/validation";

import type { EgressAuditSink } from "#contracts/ports/egress-audit-sink.port";
import type { EgressCredentialSource } from "#contracts/ports/egress-credential-source.port";
import type { EgressPolicySource } from "#contracts/ports/egress-policy-source.port";
import type { SandboxFetchProxy } from "#contracts/ports/sandbox-fetch-proxy.port";
import type { SandboxHost } from "#contracts/ports/sandbox-host.port";
import { SANDBOX_CONFIG_SCHEMA } from "#core/constants/sandbox-config-schema.constant";

/**
 * The sandbox settings.
 *
 * @example
 * export class SandboxConfig extends BaseSandboxConfig {
 *   override host: DriverName<SandboxHost> = "docker";
 * }
 */
export class SandboxOptions extends Schema {
  /**
   * The egress proxy's token key: a sandbox's proxy password is the HMAC of its task reference under it
   * (`egressProxyUrl`); empty until the secret is set, and then no proxy URL can be made.
   */
  @Secret("SANDBOX_EGRESS_TOKEN_KEY")
  egressTokenKey = "";

  /** The `daytona` driver's API key; empty until the secret is set. */
  @Secret("SANDBOX_DAYTONA_API_KEY")
  daytonaApiKey = "";

  /** The `docker` driver: the CLI, the internal network whose only way out is the egress gateway, the work folder. */
  // reason: a nested driver option a host override replaces whole; the shipped config schema holds its rules
  @Field(SANDBOX_CONFIG_SCHEMA.shape.docker)
  docker: {
    /** The docker CLI to run. */
    binary: string;
    /** The internal network the sandboxes join; the deployment gives it no route out but the gateway. */
    network: string;
    /** The work folder inside a sandbox. */
    workdir: string;
  } = { binary: "docker", network: "stackra-sandbox-egress", workdir: "/workspace" };

  /** The `daytona` driver: the API and the gateway's address range the sandboxes may reach. */
  // reason: a nested driver option a host override replaces whole; the shipped config schema holds its rules
  @Field(SANDBOX_CONFIG_SCHEMA.shape.daytona)
  daytona: {
    /** The Daytona API base URL (HTTPS). */
    apiUrl: string;
    /**
     * The egress gateway's address range (`203.0.113.10/32`): the only network a Daytona sandbox may reach. Empty
     * means unset, and the driver refuses to create a sandbox it cannot fence.
     */
    egressCidr: string;
    /**
     * How long one control call (create, find, delete, a file or the preview URL) waits for Daytona's answer: a
     * `Duration` above zero and at most 5 minutes. 30 seconds by default, longer than a plain API call because
     * creating a sandbox from a snapshot is slow. An `exec` waits for its command instead: its own `timeoutMs`
     * plus 30 seconds (ADR 0260 amendment 2026-12-09, STA-3923).
     */
    timeout: Duration;
  } = { apiUrl: "https://app.daytona.io/api", egressCidr: "", timeout: Duration.seconds(30) };

  /** The `cloudflare_containers` driver: the Durable Object binding of the sandbox class and the snapshot bucket. */
  // reason: a nested driver option a host override replaces whole; the shipped config schema holds its rules
  @Field(SANDBOX_CONFIG_SCHEMA.shape.cloudflare)
  cloudflare: {
    /** The Durable Object namespace binding of the container sandbox class in the Worker's wrangler config. */
    binding: string;
    /** The R2 bucket binding that keeps snapshots (encrypted at rest, in the tenant's jurisdiction). */
    snapshotBucket: string;
    /** The work folder inside a sandbox, the one a snapshot keeps. */
    workdir: string;
    /** The Worker's own hostname that preview URLs are made under; empty refuses `expose`. */
    previewHostname: string;
  } = {
    binding: "SANDBOX",
    snapshotBucket: "SANDBOX_SNAPSHOTS",
    workdir: "/workspace",
    previewHostname: "",
  };

  /** The egress gateway: hosts added to the floor (the control plane), the response size cap and the time limit. */
  // reason: a nested driver option a host override replaces whole; the shipped config schema holds its rules
  @Field(SANDBOX_CONFIG_SCHEMA.shape.egress)
  egress: {
    /** Hosts no policy can open, on top of the built-in floor: the platform's own control plane. */
    floorHosts: string[];
    /** The largest response body the gateway relays, in bytes. */
    maxResponseBytes: number;
    /** The longest one request may take, in milliseconds. */
    timeoutMs: number;
  } = { floorHosts: [], maxResponseBytes: 10_485_760, timeoutMs: 30_000 };

  /**
   * Which driver runs tenant container sandboxes: `none` refuses every call (no provider bound), `memory` for unit
   * tests, `docker` for local runs and CI, `daytona` the managed fallback, `cloudflare_containers` production on the
   * Workers target.
   */
  host: DriverName<SandboxHost> = "none";

  /** Which driver sends a code step's `fetch`: `egress_gateway`, through the egress gateway. */
  fetchProxy: DriverName<SandboxFetchProxy> = "egress_gateway";

  /** Where the gateway loads a task's allow-list from: `memory` (none registered denies everything). */
  policies: DriverName<EgressPolicySource> = "memory";

  /** Where the gateway reads a connection's credential headers: `none` adds nothing, `memory` for tests. */
  credentials: DriverName<EgressCredentialSource> = "none";

  /** Where the gateway writes its audit: `log`, one structured line per request; `memory` for tests. */
  audit: DriverName<EgressAuditSink> = "log";
}

registerSchemas([[SandboxOptions, SANDBOX_CONFIG_SCHEMA]]);
