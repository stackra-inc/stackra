/**
 * Stackra file contract:
 * Purpose: `isHttpsUrl`, whether a string is an absolute `https` URL, the only kind Telegram accepts for a Mini App,
 *          a webhook and (by this module's rule) a link button.
 * Boundary: a pure function over `URL.canParse`.
 * Runtime: isomorphic
 * Governing contract: STA-3700.
 */

/**
 * True for an absolute `https:` URL.
 *
 * @example
 * isHttpsUrl("https://app.acme.test/telegram/link"); // true
 */
export function isHttpsUrl(url: string): boolean {
  return URL.canParse(url) && new URL(url).protocol === "https:";
}
