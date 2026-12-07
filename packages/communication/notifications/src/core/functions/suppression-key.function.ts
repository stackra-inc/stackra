/**
 * Stackra file contract:
 * Purpose: `suppressionKey(channel, address)`, the key a `SuppressionList` driver stores instead of the address: the
 *          lower-case hex SHA-256 of `<channel>:<address>`, the address trimmed and lower-cased first, so
 *          `Ada@Example.com ` and `ada@example.com` are one entry.
 * Boundary: pure and isomorphic (Web Crypto `subtle.digest`, so it runs on Node and on Workers). The hash is a
 *           pseudonym, not anonymity: it keeps addresses out of the table, logs and exports (ADR 0134), and is
 *           unkeyed on purpose, so a rotated secret never orphans the list.
 * Runtime: isomorphic
 * Governing contract: ADR 0134 (personal data is resolved, not copied); STA-3543.
 */
import type { NotificationChannel } from "#contracts/enums/notification-channel.enum";

/**
 * The stored key of `address` on `channel`.
 *
 * @example
 * await suppressionKey(NotificationChannel.Mail, " Ada@Example.com"); // 64 hex characters
 */
export async function suppressionKey(
  channel: NotificationChannel,
  address: string,
): Promise<string> {
  const normalised = address.trim().toLowerCase();
  if (normalised === "") throw new TypeError("suppressionKey: the address is empty");
  const digest = await globalThis.crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${channel}:${normalised}`),
  );
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
