/**
 * Stackra file contract:
 * Purpose: `hmacBase64Url`, the HMAC-SHA256 of a string under a secret as unpadded base64url: the one MAC both edge
 *          signatures (`signEdgeRequest`, `signEdgeHeaders`) are made of.
 * Boundary: a pure function over Web Crypto, so it runs in a Worker and in Node alike; internal to the package (not in
 *           a barrel). The secret is never logged.
 * Runtime: isomorphic
 * Governing contract: ADR 0437 (decision 4).
 */

/**
 * The unpadded base64url HMAC-SHA256 of `text` under `secret`.
 *
 * @example
 * await hmacBase64Url("a\nb", "secret"); // "…" (43 characters)
 */
export async function hmacBase64Url(text: string, secret: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(text)));
  return btoa(String.fromCodePoint(...mac))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}
