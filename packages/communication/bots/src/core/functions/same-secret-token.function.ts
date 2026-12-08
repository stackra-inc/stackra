/**
 * Stackra file contract:
 * Purpose: `sameSecretToken`, whether the secret token a webhook delivery carries equals the expected one, compared
 *          in constant time.
 * Boundary: both values are HMAC-SHA-256'd under a fresh random key and the digests are compared byte by byte with no
 *           early exit, so neither the content nor the length of the expected token leaks through timing. An empty
 *           expected token never matches (a bot without a webhook secret accepts no delivery).
 * Runtime: isomorphic
 * Governing contract: STA-3700 (the webhook verifies Telegram's secret token on every call).
 */

/** HMAC-SHA-256 of `value` under `key`. */
async function mac(key: CryptoKey, value: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));
}

/**
 * True when `received` equals `expected`.
 *
 * @example
 * if (!(await sameSecretToken(config.telegramWebhookSecret, headers[TELEGRAM_SECRET_TOKEN_HEADER] ?? ""))) throw …;
 */
export async function sameSecretToken(expected: string, received: string): Promise<boolean> {
  if (expected === "") return false;
  const key = await crypto.subtle.generateKey({ name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const [a, b] = await Promise.all([mac(key, expected), mac(key, received)]);
  let difference = 0;
  for (let index = 0; index < a.length; index += 1) difference |= (a[index] ?? 0) ^ (b[index] ?? 0);
  return difference === 0;
}
