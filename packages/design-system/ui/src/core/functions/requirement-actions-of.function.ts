/**
 * Stackra file contract:
 * Purpose: `requirementActionsOf`, the actions a requirement's state allows and the one main action: start when not
 *          started and nothing blocks it; mark waiting while in progress; run the check when automatic, started and
 *          not done; attest when attested and not done; mark done when started, unblocked and proved (an answer is
 *          recorded, or the last check passed). The main action is the first allowed of start, complete, attest,
 *          check and waiting.
 * Boundary: pure. It only keeps the parts from offering an action the state cannot take; the server decides and
 *           refuses an action the state does not allow.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3: the same answer on web and native); ADR 0520 (one main action); STA-3735.
 */
import type { RequirementAllowedActions } from "#contracts/types/requirement-allowed-actions.type";
import type { RequirementItem } from "#contracts/types/requirement-item.type";

/** The order the main action is chosen in: the step that moves the requirement furthest comes first. */
const MAIN_ORDER = ["start", "complete", "attest", "check", "waiting"] as const;

/**
 * The actions a requirement allows.
 *
 * @example
 * requirementActionsOf(item).main; // "start" for an unblocked requirement not started
 *
 * @param item - the requirement
 * @returns each action's flag and the main action
 */
export function requirementActionsOf(
  item: Pick<RequirementItem, "status" | "checkKind" | "blockedBy" | "answer" | "lastCheck">,
): RequirementAllowedActions {
  const isBlocked = item.blockedBy.length > 0;
  const isOpen = item.status !== "done";
  const isStarted = item.status === "in_progress" || item.status === "waiting_on_store";
  const isProved =
    item.checkKind === "attested"
      ? item.answer !== null && item.answer !== ""
      : item.lastCheck?.passed === true;
  const flags = {
    start: item.status === "not_started" && !isBlocked,
    waiting: item.status === "in_progress",
    check: item.checkKind === "automatic" && isStarted,
    attest: item.checkKind === "attested" && isOpen && !isBlocked,
    complete: isStarted && !isBlocked && isProved,
  };
  return { ...flags, main: MAIN_ORDER.find((action) => flags[action]) ?? null };
}
