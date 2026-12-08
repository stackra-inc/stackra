/**
 * Stackra file contract:
 * Purpose: `isClaimLive`, whether a staff member other than `staffId` still holds a case's claim at `now`: it is in
 *          review, claimed by someone else, and the claim is younger than the claim minutes.
 * Boundary: a pure function.
 * Runtime: isomorphic
 * Governing contract: STA-3547.
 */
import { ModerationStatus } from "#contracts/enums/moderation-status.enum";
import type { ModerationCase } from "#contracts/types/moderation-case.type";

/**
 * True when another staff member's claim blocks `staffId`.
 *
 * @example
 * if (isClaimLive(found, staffId, now, rules.claimMinutes)) throw ModerationCaseClaimedError.create();
 */
export function isClaimLive(
  moderationCase: ModerationCase,
  staffId: string,
  now: Date,
  claimMinutes: number,
): boolean {
  if (moderationCase.status !== ModerationStatus.InReview) return false;
  if (moderationCase.claimedBy === undefined || moderationCase.claimedBy === staffId) return false;
  const claimedAt = moderationCase.claimedAt?.getTime() ?? 0;
  return now.getTime() - claimedAt < claimMinutes * 60_000;
}
