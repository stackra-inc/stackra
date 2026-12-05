/**
 * Stackra file contract:
 * Purpose: `warnItemIdentity`, the development warning for an item whose identity is ambiguous (STA-3297): it gives
 *          both `id` and the deprecated `key`, or neither. Once per message, so a list does not flood the console.
 * Boundary: writes one `console.warn` per message; the caller decides whether it runs (development only).
 * Runtime: isomorphic
 * Governing contract: STA-3297 (review M2: exactly one of `id` and `key`).
 */

/** The messages already given. */
const WARNED = new Set<string>();

/**
 * Warns once with `message`.
 *
 * @param message - what is wrong with the item, naming the component.
 * @example
 * warnItemIdentity("BarList item gives neither `id` nor `key`");
 */
export function warnItemIdentity(message: string): void {
  if (WARNED.has(message)) return;
  WARNED.add(message);
  // oxlint-disable-next-line no-console -- reason: a developer warning; @stackra/ui has no logger dependency
  console.warn(`@stackra/ui: ${message}.`);
}
