/**
 * Stackra file contract:
 * Purpose: `EgressGateway`, the egress gateway every outbound call of a tenant sandbox or code step passes (ADR 0543
 *          decision 4). For each request under a task's `EgressPolicy` it: refuses a URL it cannot read, one with user
 *          info, and any scheme but HTTP(S); refuses a host on the platform floor (`isFloorHost` plus
 *          `sandbox.egress.floorHosts`) whatever the policy says; refuses a host not on the policy's allow-list (deny
 *          by default); drops the hop-by-hop and proxy headers; for a host the policy gives a credential, reads its
 *          headers from `EgressCredentialSource` and sets them over the sandbox's own, and sends a plain `http:`
 *          request to that host as `https:` (TLS starts at the gateway, so the sandbox never holds the secret); sends
 *          it with redirects returned, not followed (each hop comes back through the gateway), under the time limit
 *          (`sandbox.egress.timeoutMs`: the wait for the response headers through `outboundFetch`, and what is left
 *          of it for the body), reading at most `maxResponseBytes`; and writes one `EgressAuditEntry` for every request, allowed or
 *          denied, before it answers.
 * Boundary: a service over three ports and `outboundFetch`, so it runs on every target. A request is sent once
 *           (`attempts: 1`): the sandbox decides whether to repeat it, and each send is one audit entry. A denial is
 *           `EgressDeniedError`, written to the audit first; an audit write that fails rejects the request (the audit
 *           fails closed). The entry holds no body, query, header or credential. It cannot see DNS: a public name
 *           resolving to a private address is stopped by the gateway's network, which routes no private range.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decisions 4 and 8); ADR 0308 (rule 12: credentials from the integrations vault);
 *                     ADR 0154 (decision 5: the code step's audited egress); ADR 0260 (amendment 2026-12-09,
 *                     STA-3923: the request is bounded by `sandbox.egress.timeoutMs`).
 */
import { Service } from "@stackra/container";
import { Duration } from "@stackra/contracts";
import type { Clock } from "@stackra/contracts";
import { outboundFetch, RequestTimedOutError } from "@stackra/transport";

import type {
  EgressAuditEntry,
  EgressAuditSink,
  EgressCredentialSource,
  EgressDenialReason,
  EgressPolicy,
} from "#contracts/index";
import type { SandboxConfig } from "#config/sandbox.config";
import { EGRESS_DROPPED_HEADERS } from "#core/constants/egress-dropped-headers.constant";
import { EgressDeniedError } from "#core/errors/egress-denied.error";
import { isFloorHost } from "#core/functions/is-floor-host.function";
import { matchesHost } from "#core/functions/matches-host.function";
import type { EgressRequest } from "#core/types/egress-request.type";
import type { EgressResponse } from "#core/types/egress-response.type";

/** The fields of an audit entry that describe the request. */
type Described = Pick<EgressAuditEntry, "host" | "method" | "path" | "bytesOut">;

/** `body`'s size in bytes. */
const sizeOf = (body: Uint8Array | string | undefined): number =>
  body === undefined
    ? 0
    : typeof body === "string"
      ? new TextEncoder().encode(body).byteLength
      : body.byteLength;

/**
 * Sends a task's outbound requests under its policy.
 *
 * @example
 * const response = await gateway.send({ url: "https://api.github.com/user", method: "GET", headers: {} }, policy);
 */
export class EgressGateway extends Service {
  /** The credential headers of a policy's connections. */
  private readonly credentials: EgressCredentialSource;

  /** Where the one entry per request goes. */
  private readonly audit: EgressAuditSink;

  /** The floor, the size cap and the time limit. */
  private readonly config: SandboxConfig;

  /** The time of each entry. */
  private readonly clock: Clock;

  /**
   * @param credentials - the credential headers of a policy's connections.
   * @param audit - where the one entry per request goes.
   * @param config - `sandbox.egress`: the floor, the size cap and the time limit.
   * @param clock - the time of each entry.
   */
  constructor(
    credentials: EgressCredentialSource,
    audit: EgressAuditSink,
    config: SandboxConfig,
    clock: Clock,
  ) {
    super();
    this.credentials = credentials;
    this.audit = audit;
    this.config = config;
    this.clock = clock;
  }

  /**
   * Sends `request` under `policy`, or refuses it.
   *
   * @param signal - aborted when the caller gives up (the run or the sandbox ended).
   * @throws EgressDeniedError when the URL, the floor, the allow-list or the size cap refuses it.
   */
  async send(
    request: EgressRequest,
    policy: EgressPolicy,
    signal?: AbortSignal,
  ): Promise<EgressResponse> {
    const started = Date.now();
    const method = request.method.toUpperCase();
    let url: URL;
    try {
      url = new URL(request.url);
    } catch {
      return this.deny(policy, { host: "", method, path: "", bytesOut: 0 }, "url", started);
    }
    const host = url.hostname.replaceAll(/^\[|\]$/g, "").toLowerCase();
    const described: Described = {
      host,
      method,
      path: url.pathname,
      bytesOut: sizeOf(request.body),
    };
    if (url.protocol !== "http:" && url.protocol !== "https:")
      return this.deny(policy, described, "scheme", started);
    if (url.username !== "" || url.password !== "")
      return this.deny(policy, described, "url", started);
    if (isFloorHost(host, this.config.egress.floorHosts))
      return this.deny(policy, described, "floor", started);
    if (!policy.allow.some((entry) => matchesHost(host, entry)))
      return this.deny(policy, described, "not_allowed", started);

    const headers: Record<string, string> = {};
    for (const [name, value] of Object.entries(request.headers)) {
      const lower = name.toLowerCase();
      if (!EGRESS_DROPPED_HEADERS.has(lower)) headers[lower] = value;
    }
    const credential = policy.credentials.find((entry) => matchesHost(host, entry.host));
    if (credential !== undefined) {
      const added = await this.credentials.headersFor(policy.scopeId, credential.connection, host);
      for (const [name, value] of Object.entries(added)) headers[name.toLowerCase()] = value;
      // TLS starts here, so a sandbox that calls a credentialed host over plain HTTP never holds the secret.
      if (url.protocol === "http:") url.protocol = "https:";
    }

    // The configured time limit, as the `Duration` outboundFetch takes; it also bounds the body read below.
    const limit = Duration.parse(`${this.config.egress.timeoutMs}ms`);
    const withCredential = credential !== undefined;
    // An allowed request is audited whatever happens upstream: status 0 says nothing came back.
    const allowed = (status: number, bytesIn: number): Promise<void> =>
      this.writeEntry(policy, {
        ...described,
        decision: "allowed",
        status,
        bytesIn,
        durationMs: Date.now() - started,
        credential: withCredential,
      });
    let response: Response;
    const sentAt = Date.now();
    try {
      response = await outboundFetch(url, {
        name: "sandbox.egress",
        timeout: limit,
        // Once: the sandbox decides whether to repeat a request, and each send is one audit entry.
        attempts: 1,
        method,
        headers,
        redirect: "manual",
        // The run's or the sandbox's end; outboundFetch combines it with the timeout.
        ...(signal === undefined ? {} : { signal }),
        ...(request.body === undefined || method === "GET" || method === "HEAD"
          ? {}
          : {
              body: typeof request.body === "string" ? request.body : new Uint8Array(request.body),
            }),
      });
    } catch (error) {
      await allowed(0, 0);
      throw error;
    }
    const responseHeaders: Record<string, string> = {};
    response.headers.forEach((value, name) => {
      responseHeaders[name] = value;
    });
    let body: Uint8Array | undefined;
    try {
      // What the headers left of the one limit: the whole request, body included, gets `timeoutMs`.
      const left = Math.max(1, Duration.toMilliseconds(limit) - (Date.now() - sentAt));
      body = await this.readCapped(response, limit, left, signal);
    } catch (error) {
      await allowed(response.status, 0);
      throw error;
    }
    if (body === undefined)
      return this.deny(policy, described, "too_large", started, response.status, withCredential);
    await allowed(response.status, body.byteLength);
    return { status: response.status, headers: responseHeaders, body };
  }

  /**
   * Checks a `CONNECT` tunnel to `host:port` under `policy` (the floor and the allow-list; a tunnel carries TLS end to
   * end, so no credential is added: a credentialed host is called over plain HTTP through the proxy, and the gateway
   * starts TLS) and returns the function that writes its one audit entry when the tunnel closes.
   *
   * @throws EgressDeniedError when the floor or the allow-list refuses the host.
   */
  async openTunnel(
    host: string,
    port: number,
    policy: EgressPolicy,
  ): Promise<(bytesOut: number, bytesIn: number) => Promise<void>> {
    const started = Date.now();
    const name = host.replaceAll(/^\[|\]$/g, "").toLowerCase();
    const described: Described = { host: name, method: "CONNECT", path: `:${port}`, bytesOut: 0 };
    if (isFloorHost(name, this.config.egress.floorHosts))
      return this.deny(policy, described, "floor", started);
    if (!policy.allow.some((entry) => matchesHost(name, entry)))
      return this.deny(policy, described, "not_allowed", started);
    return (bytesOut, bytesIn) =>
      this.writeEntry(policy, {
        ...described,
        bytesOut,
        decision: "allowed",
        status: 200,
        bytesIn,
        durationMs: Date.now() - started,
        credential: false,
      });
  }

  /**
   * Audits and refuses `request` under `policy` for `reason`, for a check the caller made itself (the HTTP proxy's
   * DNS check finds a public name that resolves to a floor address).
   *
   * @throws EgressDeniedError always.
   */
  async refuse(
    request: EgressRequest,
    policy: EgressPolicy,
    reason: EgressDenialReason,
  ): Promise<never> {
    let host = "";
    let path = "";
    try {
      const url = new URL(request.url);
      host = url.hostname.replaceAll(/^\[|\]$/g, "").toLowerCase();
      path = url.pathname;
    } catch {
      // An unreadable URL is still audited, with no host.
    }
    const described = {
      host,
      method: request.method.toUpperCase(),
      path,
      bytesOut: sizeOf(request.body),
    };
    return this.deny(policy, described, reason, Date.now());
  }

  /**
   * Audits and refuses a request whose reference names no task (`no_policy`): the entry's tenant and actor are empty
   * and its task is the reference.
   *
   * @throws EgressDeniedError always.
   */
  async denyUnknown(reference: string, request: EgressRequest): Promise<never> {
    const nobody: EgressPolicy = {
      scopeId: "",
      taskId: reference,
      actor: "",
      allow: [],
      credentials: [],
    };
    return this.refuse(request, nobody, "no_policy");
  }

  /**
   * Audits and refuses a request.
   *
   * @throws EgressDeniedError always.
   */
  private async deny(
    policy: EgressPolicy,
    described: Described,
    reason: EgressDenialReason,
    started: number,
    status = 0,
    credential = false,
  ): Promise<never> {
    await this.writeEntry(policy, {
      ...described,
      decision: "denied",
      reason,
      status,
      bytesIn: 0,
      durationMs: Date.now() - started,
      credential,
    });
    throw EgressDeniedError.create({ host: described.host, reason });
  }

  /** Writes the entry of one request under `policy`. */
  private async writeEntry(
    policy: EgressPolicy,
    fields: Omit<EgressAuditEntry, "at" | "scopeId" | "taskId" | "actor">,
  ): Promise<void> {
    await this.audit.write({
      at: this.clock.now().toISOString(),
      scopeId: policy.scopeId,
      taskId: policy.taskId,
      ...(policy.sandboxId === undefined ? {} : { sandboxId: policy.sandboxId }),
      actor: policy.actor,
      ...(policy.onBehalfOf === undefined ? {} : { onBehalfOf: policy.onBehalfOf }),
      ...fields,
    });
  }

  /**
   * The body of `response`, or `undefined` when it passes the size cap (the rest is not read). The read gets what the
   * headers left of the time limit (`leftMs` of `limit`), which `outboundFetch` does not apply once the headers are in:
   * a body that drips for longer is cancelled and refused as `RequestTimedOutError`, so the whole request, body
   * included, still has the one limit it had before it went through `outboundFetch`.
   * The caller's `signal` ends the read too, with its own reason.
   *
   * @throws RequestTimedOutError when the body takes longer than `limit`.
   */
  private async readCapped(
    response: Response,
    limit: Duration,
    leftMs: number,
    signal: AbortSignal | undefined,
  ): Promise<Uint8Array | undefined> {
    const cap = this.config.egress.maxResponseBytes;
    if (response.body === null) return new Uint8Array();
    const reader = response.body.getReader();
    // Why the read was cancelled, if it was: a cancelled read ends as `done`, which must not pass as a short body.
    let stopped: unknown;
    const stop = (reason: unknown): void => {
      stopped ??= reason;
      void reader.cancel();
    };
    const timer = setTimeout(() => stop(RequestTimedOutError.create({ timeout: limit })), leftMs);
    const onAbort = (): void => stop(signal?.reason);
    signal?.addEventListener("abort", onAbort, { once: true });
    try {
      const chunks: Uint8Array[] = [];
      let total = 0;
      for (;;) {
        // oxlint-disable-next-line no-await-in-loop -- a stream is read chunk by chunk, in order
        const { done, value } = await reader.read();
        if (stopped !== undefined) throw stopped;
        if (done) break;
        total += value.byteLength;
        if (total > cap) {
          await reader.cancel();
          return undefined;
        }
        chunks.push(value);
      }
      const body = new Uint8Array(total);
      let offset = 0;
      for (const chunk of chunks) {
        body.set(chunk, offset);
        offset += chunk.byteLength;
      }
      return body;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    }
  }
}
