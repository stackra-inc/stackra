/**
 * Stackra file contract:
 * Purpose: `CustomHostnameApiRequest`, one Cloudflare v4 API call as `customHostnameRequest` describes it: the method,
 *          the path under the API base (`https://api.cloudflare.com/client/v4`) and the JSON body, in the API's own
 *          snake_case keys (STA-3549).
 * Boundary: type only. `CloudflareCustomHostnamesDriver` sends it with its own token from the secret store; no token,
 *           header or client is part of it.
 * Runtime: isomorphic
 * Governing contract: ADR 0276 (decisions 4 and 8), ADR 0437 (decisions 10 and 12); STA-3549.
 */

/** One Cloudflare custom-hostname API call. */
export type CustomHostnameApiRequest = {
  /** The HTTP method of the call. */
  readonly method: "GET" | "POST" | "DELETE";
  /** The API path, such as `/zones/<zone id>/custom_hostnames`. */
  readonly path: string;
  /** The JSON body, for a call that sends one. */
  readonly body?: Readonly<Record<string, unknown>>;
};
