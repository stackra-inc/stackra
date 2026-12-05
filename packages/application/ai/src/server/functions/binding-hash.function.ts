/**
 * Stackra file contract:
 * Purpose: `bindingHash(value)`, the SHA-256 (hex) of `value`'s canonical JSON (object keys sorted), so a decision
 *          token is bound to exactly the tool, the arguments and the preview the person saw.
 * Boundary: pure apart from Web Crypto (isomorphic). Equal values hash equally whatever their key order.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 24: the token is bound to a hash of the tool, the arguments and the preview).
 */

/** JSON with object keys sorted. */
function canonical(value: unknown): string {
  return (
    JSON.stringify(value, (_key, inner: unknown) =>
      inner !== null && typeof inner === "object" && !Array.isArray(inner)
        ? Object.fromEntries(
            Object.entries(inner).toSorted(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
          )
        : inner,
    ) ?? "null"
  );
}

/**
 * The binding hash of `value`.
 *
 * @example
 * const hash = await bindingHash({ tool, input, preview });
 */
export async function bindingHash(value: unknown): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(canonical(value)),
  );
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
