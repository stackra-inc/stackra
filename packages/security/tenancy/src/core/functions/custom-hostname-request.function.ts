/**
 * Stackra file contract:
 * Purpose: `customHostnameRequest(call)`, the Cloudflare for SaaS custom-hostname calls a scope's own domain needs:
 *          create (DV certificate validated by TXT, the scope id in the hostname's custom metadata so the edge and
 *          support can trace it), read (to poll the state) and delete (at once on removal, failure or expiry, so no
 *          hostname dangles). Moved here from @stackra/infra-cloudflare so a runtime service can use it (STA-3549).
 * Boundary: pure; describes the call, never sends it. `CloudflareCustomHostnamesDriver` sends it with its own API
 *           token; the hostname registry and the ownership proof are the tenancy service's (ADR 0276 decisions 1 and
 *           2), and the SaaS zone and its fallback origin are @stackra/infra-cloudflare's `cloudflareZone`.
 * Runtime: isomorphic
 * Governing contract: ADR 0276 (decisions 4 and 8), ADR 0437 (decision 10), owner decision D8 (custom domains day 1);
 *                     STA-3549.
 */
import { HOSTNAME_PATTERN } from "#core/constants/hostname-pattern.constant";
import type { TlsVersion } from "#core/enums/tls-version.enum";
import { CustomHostnameInvalidError } from "#core/errors/custom-hostname-invalid.error";
import type { CustomHostnameApiRequest } from "#core/types/custom-hostname-api-request.type";

/** A Cloudflare id: no path separator, never empty. */
const ID = /^[A-Za-z0-9_-]+$/;

/**
 * The API call for `call` on the SaaS zone `call.zoneId`.
 *
 * @param call - `create` with the hostname, the owning scope's id and the minimum TLS version (`1.2` by default);
 *               `get` or `delete` with the custom hostname's Cloudflare id.
 * @throws CustomHostnameInvalidError when the hostname is not a lower-case host name or an id is malformed; its
 *         `fieldErrors` name each bad field, in order.
 * @example
 * customHostnameRequest({ action: "create", zoneId, hostname: "shop.acme.example", scopeId: "scp_01J…" });
 * // { method: "POST", path: `/zones/${zoneId}/custom_hostnames`, body: { hostname: "shop.acme.example", ssl: … } }
 */
export function customHostnameRequest(
  call:
    | {
        readonly action: "create";
        readonly zoneId: string;
        readonly hostname: string;
        readonly scopeId: string;
        readonly minTlsVersion?: TlsVersion;
      }
    | {
        readonly action: "get" | "delete";
        readonly zoneId: string;
        readonly customHostnameId: string;
      },
): CustomHostnameApiRequest {
  const invalid: [string, string][] = [
    ...(ID.test(call.zoneId) ? [] : [["zoneId", "invalid_zone_id"] as [string, string]]),
    ...(call.action === "create"
      ? [
          ...(call.hostname.length <= 253 && HOSTNAME_PATTERN.test(call.hostname)
            ? []
            : [["hostname", "invalid_hostname"] as [string, string]]),
          ...(call.scopeId.length > 0 ? [] : [["scopeId", "required"] as [string, string]]),
        ]
      : ID.test(call.customHostnameId)
        ? []
        : [["customHostnameId", "invalid_custom_hostname_id"] as [string, string]]),
  ];
  if (invalid.length > 0)
    throw CustomHostnameInvalidError.create({}, { fieldErrors: Object.fromEntries(invalid) });

  const base = `/zones/${call.zoneId}/custom_hostnames`;
  if (call.action !== "create")
    return {
      method: call.action === "get" ? "GET" : "DELETE",
      path: `${base}/${call.customHostnameId}`,
    };
  return {
    method: "POST",
    path: base,
    body: {
      hostname: call.hostname,
      ssl: {
        method: "txt",
        type: "dv",
        settings: { min_tls_version: call.minTlsVersion ?? "1.2" },
      },
      custom_metadata: { scope: call.scopeId },
    },
  };
}
