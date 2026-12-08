/**
 * Stackra file contract:
 * Purpose: `egressProxyUrl(gateway, reference, key)`, the proxy URL a `SandboxSpec.egressProxy` carries for one task:
 *          the gateway's address with the task reference as the user name and its `egressProxyToken` as the password,
 *          so every request the sandbox sends through `HTTP_PROXY`/`HTTPS_PROXY` names its task and proves it.
 * Boundary: pure apart from the token's hashing. The gateway URL must be `http:` (the sandbox speaks plain HTTP to the
 *           gateway inside the provider's private network; TLS to upstreams starts at the gateway or runs through a
 *           `CONNECT` tunnel).
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decision 4).
 */
import { egressProxyToken } from "#core/functions/egress-proxy-token.function";

/**
 * The proxy URL of `reference`'s sandbox.
 *
 * @param gateway - the egress proxy's address, e.g. `http://egress.internal:3128`.
 * @throws TypeError when the gateway URL is not `http:` or the key is empty.
 * @example
 * await egressProxyUrl("http://egress.internal:3128", "task_7", key); // "http://task_7:x3Jt…@egress.internal:3128"
 */
export async function egressProxyUrl(
  gateway: string,
  reference: string,
  key: string,
): Promise<string> {
  const url = new URL(gateway);
  if (url.protocol !== "http:")
    throw new TypeError(`the egress proxy must be http:, not ${url.protocol}`);
  url.username = encodeURIComponent(reference);
  url.password = await egressProxyToken(key, reference);
  return url.toString().replace(/\/$/, "");
}
