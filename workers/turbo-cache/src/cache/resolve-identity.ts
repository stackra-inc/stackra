/**
 * Stackra file contract:
 * Purpose: `resolveIdentity(bearer, settings, now)`, who a request is: the hashed token table first, then the
 *          migration token. The SHA-256 of the bearer is compared with every table entry in constant time, without an
 *          early exit, so the time taken says nothing about which entry (if any) matched. The legacy token reads and
 *          writes its own namespace before the cutover and only reads from the cutover on (STA-3969).
 * Boundary: pure apart from Web Crypto (`crypto.subtle`, present in Workers and Node); no token or hash is logged or
 *           returned, only the entry's name, role and namespace.
 * Runtime: worker
 * Governing contract: ADR 0026 (decision 2; amendment 2026-12-09: scoped tokens); ADR 0009 (secrets).
 */
import type { TurboCacheIdentity, TurboCacheSettings } from "#src/interfaces";

import { tokensMatch } from "./tokens-match";

const encoder = new TextEncoder();

/** 64 hex characters as 32 bytes (the table's hashes are checked lower-case hex). */
const bytesOf = (hex: string): Uint8Array => {
  const bytes = new Uint8Array(hex.length / 2);
  for (let index = 0; index < bytes.length; index += 1)
    bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  return bytes;
};

/** Whether two 32-byte digests are equal, walking every byte. */
const sameDigest = (a: Uint8Array, b: Uint8Array): boolean => {
  let difference = a.length ^ b.length;
  for (let index = 0; index < a.length; index += 1) difference |= (a[index] ?? 0) ^ (b[index] ?? 0);
  return difference === 0;
};

/**
 * The identity a bearer token resolves to, or `undefined` when it matches no configured token.
 *
 * @example
 * const identity = await resolveIdentity(bearer, settings, Date.now());
 * if (identity === undefined) return new Response(null, { status: 401 });
 */
export async function resolveIdentity(
  bearer: string,
  settings: TurboCacheSettings,
  now: number,
): Promise<TurboCacheIdentity | undefined> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(bearer)));
  let found: TurboCacheIdentity | undefined;
  for (const token of settings.tokens) {
    // Every entry is compared; the first match is kept, the loop never stops early.
    const match = sameDigest(digest, bytesOf(token.sha256));
    if (match && found === undefined)
      found = { name: token.name, role: token.role, namespace: token.namespace };
  }
  if (found !== undefined) return found;

  const legacy = settings.legacy;
  if (legacy === undefined || !(await tokensMatch(bearer, legacy.token))) return undefined;
  return {
    name: "legacy",
    role: now < legacy.writesUntil ? "readwrite" : "read",
    namespace: legacy.namespace,
  };
}
