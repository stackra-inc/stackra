/**
 * Stackra file contract:
 * Purpose: `ModerationRules`, the dashboard settings `ModerationService` applies on each call: the auto-hide threshold
 *          and how long a claim lasts.
 * Boundary: a type only; the node layer resolves `ModerationSettings` for the scope and passes this in, so the
 *           isomorphic service reads no settings store itself.
 * Runtime: isomorphic
 * Governing contract: STA-3547.
 */

/** The resolved moderation settings. */
export interface ModerationRules {
  /** Open reports that hide an item; 0 never hides automatically. */
  readonly autoHideThreshold: number;

  /** Minutes a claim lasts. */
  readonly claimMinutes: number;
}
