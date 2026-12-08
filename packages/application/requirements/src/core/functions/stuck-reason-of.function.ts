/**
 * Stackra file contract:
 * Purpose: `stuckReasonOf(snapshot, definition, now, windows)`, why a scope's requirement belongs in the staff queue,
 *          or null when it does not.
 * Boundary: pure. An open support conversation on a requirement not done always queues it. Otherwise: in progress with
 *           no change for `stuckAfterDays`; waiting on the store for longer than the requirement's typical
 *           `maxDays` (or `stuckAfterDays` when it has none). A done or untouched requirement is never stuck.
 * Runtime: isomorphic
 * Governing contract: STA-3735 ("Figentra staff see a queue of members stuck on a requirement").
 */
import type { RequirementDefinition } from "#contracts/types/requirement-definition.type";
import type { StuckReason } from "#contracts/enums/stuck-reason.enum";
import type { ProgressSnapshot } from "#core/types/progress-snapshot.type";

/** A day in milliseconds. */
const DAY = 86_400_000;

/**
 * The windows come from `RequirementsSettings`.
 *
 * @example
 * stuckReasonOf(snapshot, definition, now, { stuckAfterDays: 7 }); // "waiting_on_member"
 */
export function stuckReasonOf(
  snapshot: ProgressSnapshot,
  definition: RequirementDefinition | undefined,
  now: Date,
  windows: { readonly stuckAfterDays: number },
): StuckReason | null {
  if (snapshot.status === "done" || snapshot.status === "not_started") {
    return snapshot.status === "not_started" && snapshot.supportConversationId !== null
      ? "support_requested"
      : null;
  }
  if (snapshot.supportConversationId !== null) return "support_requested";
  if (snapshot.status === "in_progress") {
    return now.getTime() - snapshot.updatedAt.getTime() >= windows.stuckAfterDays * DAY
      ? "waiting_on_member"
      : null;
  }
  const allowedDays = definition?.typicalWait?.maxDays ?? windows.stuckAfterDays;
  return now.getTime() - snapshot.statusSince.getTime() > allowedDays * DAY
    ? "waiting_on_store"
    : null;
}
