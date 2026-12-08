/**
 * Stackra file contract:
 * Purpose: `egressProxyToken(key, reference)`, the token that proves a sandbox may use the egress proxy for the task
 *          `reference` names: base64url HMAC-SHA-256 of the reference under the gateway's key
 *          (`SANDBOX_EGRESS_TOKEN_KEY`). The sandbox sends it as the password of its proxy URL; the proxy recomputes it.
 * Boundary: pure and web-standard (Web Crypto), so the caller that creates a sandbox and the proxy that checks it can
 *           run anywhere. It refuses an empty key (a token anyone could compute). The token is a credential of the
 *           sandbox's own proxy access, not of any upstream: it opens nothing the task's policy does not allow.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decisions 4 and 5).
 */

/**
 * The proxy token of `reference`.
 *
 * @param key - the gateway's token key.
 * @param reference - the task reference the sandbox's policy is registered under.
 * @throws TypeError when the key is empty.
 * @example
 * await egressProxyToken(config.egressTokenKey, "task_7"); // "x3Jt…"
 */
export async function egressProxyToken(key: string, reference: string): Promise<string> {
  if (key === "")
    throw new TypeError("SANDBOX_EGRESS_TOKEN_KEY is unset, so no proxy token can be made");
  const encoder = new TextEncoder();
  const hmac = await crypto.subtle.importKey(
    "raw",
    encoder.encode(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = new Uint8Array(
    await crypto.subtle.sign("HMAC", hmac, encoder.encode(reference)),
  );
  let binary = "";
  // oxlint-disable-next-line unicorn/prefer-code-point -- a binary string: every character is one byte, so the code unit is the byte
  for (const byte of signature) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}
