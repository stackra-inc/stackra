/**
 * Stackra file contract:
 * Purpose: `CloudflareCustomHostnamesDriver`, the Cloudflare for SaaS driver of `CustomHostnames` (STA-3549): create a
 *          scope's custom hostname with a TXT-validated DV certificate and the scope id in its custom metadata, read it
 *          back as a `CustomHostname` (its state through `customHostnameState`, the ownership and certificate TXT
 *          records still to add), and delete it.
 * Boundary: one HTTPS call per step through `outboundFetch` (no SDK, so it runs on Node and on Workers; one attempt,
 *           as before), described by `customHostnameRequest`, with `CustomHostnamesConfig.apiToken` as a bearer token
 *           and the configured `timeoutSeconds`. Creating a host name Cloudflare already holds (409) looks it up by name: the same scope's answers
 *           that one, another scope's is `CustomHostnameTakenError`. A missing hostname (404) is `undefined` on read
 *           and success on delete. A timeout, a network failure, a 429 or a 5xx is `CustomHostnamesUnavailableError`
 *           (retryable); any other 4xx is a bug and throws an `Error` naming the method, path and status, never a body
 *           or the token.
 * Runtime: isomorphic
 * Governing contract: ADR 0276 (decisions 3, 4, 7 and 8); ADR 0437 (decision 10); ADR 0263 (ports and drivers);
 *                     STA-3549; ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { Driver } from "@stackra/container";
import { Duration } from "@stackra/contracts";
import { outboundFetch } from "@stackra/transport";

import type { CustomHostnamesConfig } from "#config/custom-hostnames.config";
import { CustomHostnameState } from "#core/enums/custom-hostname-state.enum";
import { DnsTxtRecordPurpose } from "#core/enums/dns-txt-record-purpose.enum";
import type { TlsVersion } from "#core/enums/tls-version.enum";
import { CustomHostnameTakenError } from "#core/errors/custom-hostname-taken.error";
import { CustomHostnamesUnavailableError } from "#core/errors/custom-hostnames-unavailable.error";
import { customHostnameRequest } from "#core/functions/custom-hostname-request.function";
import { customHostnameState } from "#core/functions/custom-hostname-state.function";
import { CustomHostnames } from "#core/ports/custom-hostnames.port";
import type { CustomHostnameApiRequest } from "#core/types/custom-hostname-api-request.type";
import type { CustomHostname } from "#core/types/custom-hostname.type";
import type { DnsTxtRecord } from "#core/types/dns-txt-record.type";

/** The fields of Cloudflare's custom hostname this driver reads; the rest stay unread. */
interface CloudflareHostname {
  readonly id?: unknown;
  readonly hostname?: unknown;
  readonly status?: unknown;
  readonly ssl?: {
    readonly status?: unknown;
    readonly txt_name?: unknown;
    readonly txt_value?: unknown;
    readonly validation_records?: readonly {
      readonly txt_name?: unknown;
      readonly txt_value?: unknown;
    }[];
  } | null;
  readonly ownership_verification?: { readonly name?: unknown; readonly value?: unknown } | null;
  readonly custom_metadata?: { readonly scope?: unknown } | null;
}

/** `value` when it is a non-empty string, else `undefined`. */
const text = (value: unknown): string | undefined =>
  typeof value === "string" && value !== "" ? value : undefined;

/** A TXT record of `purpose` when both its name and value are present. */
const record = (
  purpose: DnsTxtRecord["purpose"],
  name: unknown,
  value: unknown,
): DnsTxtRecord[] => {
  const n = text(name);
  const v = text(value);
  return n === undefined || v === undefined ? [] : [{ purpose, name: n, value: v }];
};

/** Cloudflare's custom hostname as the port's record. */
function hostnameOf(result: CloudflareHostname): CustomHostname {
  const status = text(result.status) ?? "pending";
  const certificate = text(result.ssl?.status);
  const state = customHostnameState({
    status,
    ssl: certificate === undefined ? null : { status: certificate },
  });
  const validation = result.ssl?.validation_records ?? [];
  const certificates =
    validation.length > 0
      ? validation.flatMap((entry) =>
          record(DnsTxtRecordPurpose.Certificate, entry.txt_name, entry.txt_value),
        )
      : record(DnsTxtRecordPurpose.Certificate, result.ssl?.txt_name, result.ssl?.txt_value);
  return {
    id: text(result.id) ?? "",
    hostname: text(result.hostname) ?? "",
    scopeId: text(result.custom_metadata?.scope) ?? "",
    state,
    records:
      state === CustomHostnameState.Active
        ? []
        : [
            ...(status === "active"
              ? []
              : record(
                  DnsTxtRecordPurpose.Ownership,
                  result.ownership_verification?.name,
                  result.ownership_verification?.value,
                )),
            ...certificates,
          ],
  };
}

/**
 * Custom hostnames on a Cloudflare for SaaS zone.
 *
 * @example
 * // runway: config.custom_hostnames = { driver: "cloudflare", zoneId }; secret TENANCY_CLOUDFLARE_API_TOKEN
 * const created = await hostnames.create({ hostname: "shop.acme.example", scopeId });
 */
export class CloudflareCustomHostnamesDriver extends Driver(CustomHostnames) {
  /** The API base URL, without a trailing slash. */
  private readonly base: string;

  /** The SaaS zone id. */
  private readonly zoneId: string;

  /** The API token. */
  private readonly token: string;

  /** The lowest TLS version a new hostname serves. */
  private readonly minTlsVersion: TlsVersion;

  /** How long one call may take (`CustomHostnamesConfig.timeoutSeconds`). */
  private readonly timeout: Duration;

  /**
   * @param config - the zone, the token, the API base, the TLS floor and the timeout.
   * @throws TypeError when the zone or the token is not set.
   */
  constructor(config: CustomHostnamesConfig) {
    super();
    if (config.zoneId === "" || config.apiToken === "")
      throw new TypeError(
        "CustomHostnamesConfig needs zoneId and the TENANCY_CLOUDFLARE_API_TOKEN secret for CloudflareCustomHostnamesDriver",
      );
    this.base = config.apiBaseUrl.replace(/\/+$/, "");
    this.zoneId = config.zoneId;
    this.token = config.apiToken;
    this.minTlsVersion = config.minTlsVersion;
    this.timeout = Duration.seconds(config.timeoutSeconds);
  }

  /** Implements `CustomHostnames.create`, documented there. */
  async create(input: {
    readonly hostname: string;
    readonly scopeId: string;
  }): Promise<CustomHostname> {
    const request = customHostnameRequest({
      action: "create",
      zoneId: this.zoneId,
      hostname: input.hostname,
      scopeId: input.scopeId,
      minTlsVersion: this.minTlsVersion,
    });
    const { status, body } = await this.call(request, [409]);
    if (status !== 409) return hostnameOf((resultOf(body) ?? {}) as CloudflareHostname);
    const found = await this.findByName(input.hostname);
    if (found === undefined || found.scopeId !== input.scopeId)
      throw CustomHostnameTakenError.create();
    return found;
  }

  /** Implements `CustomHostnames.get`, documented there. */
  async get(id: string): Promise<CustomHostname | undefined> {
    const request = customHostnameRequest({
      action: "get",
      zoneId: this.zoneId,
      customHostnameId: id,
    });
    const { status, body } = await this.call(request, [404]);
    return status === 404 ? undefined : hostnameOf((resultOf(body) ?? {}) as CloudflareHostname);
  }

  /** Implements `CustomHostnames.remove`, documented there. */
  async remove(id: string): Promise<void> {
    await this.call(
      customHostnameRequest({ action: "delete", zoneId: this.zoneId, customHostnameId: id }),
      [404],
    );
  }

  /** The custom hostname named `hostname` on the zone, or `undefined`. */
  private async findByName(hostname: string): Promise<CustomHostname | undefined> {
    const { body } = await this.call({
      method: "GET",
      path: `/zones/${this.zoneId}/custom_hostnames?hostname=${encodeURIComponent(hostname)}`,
    });
    const results = resultOf(body);
    const match = Array.isArray(results)
      ? (results as readonly CloudflareHostname[]).find((entry) => entry.hostname === hostname)
      : undefined;
    return match === undefined ? undefined : hostnameOf(match);
  }

  /**
   * Sends `request`; a status in `allowed` is answered, not thrown.
   *
   * @throws CustomHostnamesUnavailableError on a timeout, a network failure, a 429 or a 5xx.
   */
  private async call(
    request: CustomHostnameApiRequest,
    allowed: readonly number[] = [],
  ): Promise<{ status: number; body: unknown }> {
    const headers: Record<string, string> = {
      authorization: `Bearer ${this.token}`,
      accept: "application/json",
    };
    if (request.body !== undefined) headers["content-type"] = "application/json";
    let response: Response;
    try {
      response = await outboundFetch(`${this.base}${request.path}`, {
        name: "tenancy.custom_hostnames",
        timeout: this.timeout,
        // One attempt, as before: the provisioning job that calls this driver decides what to repeat.
        attempts: 1,
        method: request.method,
        headers,
        ...(request.body === undefined ? {} : { body: JSON.stringify(request.body) }),
      });
    } catch (error) {
      // `request_timed_out` or `upstream_unreachable` from the transport, kept as the cause.
      throw CustomHostnamesUnavailableError.create({}, { cause: error });
    }
    const { status } = response;
    if (!response.ok && !allowed.includes(status)) {
      const cause = new Error(`Cloudflare answered ${status} to ${request.method} ${request.path}`);
      if (status === 429 || status >= 500)
        throw CustomHostnamesUnavailableError.create({}, { cause });
      throw cause;
    }
    const raw = await response.text();
    return { status, body: raw === "" ? {} : (JSON.parse(raw) as unknown) };
  }
}

/** The `result` of a Cloudflare v4 envelope. */
function resultOf(body: unknown): unknown {
  return typeof body === "object" && body !== null && "result" in body
    ? (body as { readonly result: unknown }).result
    : undefined;
}
