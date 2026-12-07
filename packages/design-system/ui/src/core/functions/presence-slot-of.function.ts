/**
 * Stackra file contract:
 * Purpose: `presenceSlotOf`, the colour slot (1 to 5) a collaborator's avatar ring and live cursor are drawn in: their
 *          own slot when the caller gives one, else a slot derived from their id, so the same person keeps the same
 *          colour in the PresenceBar and on the CursorLayer, on every screen and every peer's device.
 * Boundary: pure. Slot `n` is the theme's categorical colour `chart-<n>`; each runtime turns that name into its
 *           theme's value. The five categorical chart colours are the set because the theme already checks each one
 *           against the surface (the palette mark contrast pairs), in light and dark.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3: the same output on web and native); ADR 0346 (decision 4); STA-3422.
 */

/** How many colour slots there are: the theme's categorical `chart-1` to `chart-5`. */
const SLOTS = 5;

/**
 * A collaborator's colour slot.
 * @param id - the collaborator's stable id (the peer or principal id); hashed when `slot` is missing
 * @param slot - an explicit slot, 1 to 5; any other whole number wraps into the range, a fraction is truncated
 * @returns the slot, 1 to 5, whose colour is `chart-<slot>`
 */
export function presenceSlotOf(id: string, slot?: number): number {
  if (slot !== undefined && Number.isFinite(slot)) {
    // Wrap any whole number into 1..5, negatives included, so a caller's own counter can be passed straight in.
    return ((((Math.trunc(slot) - 1) % SLOTS) + SLOTS) % SLOTS) + 1;
  }
  // A small string hash (FNV-1a, 32-bit): stable across runtimes and sessions, and no crypto is needed for a colour.
  let hash = 0x81_1c_9d_c5;
  for (let index = 0; index < id.length; index += 1) {
    // Each index's code point (a surrogate pair adds its whole code point, then its low half): the same on every
    // runtime, which is all a colour hash needs.
    hash ^= id.codePointAt(index) ?? 0;
    hash = Math.imul(hash, 0x01_00_01_93) >>> 0;
  }
  return (hash % SLOTS) + 1;
}
