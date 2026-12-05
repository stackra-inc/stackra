/**
 * Stackra file contract:
 * Purpose: `checkSend(text, snapshot, maxLength)`, the send rule of the assistant client: refuse an empty or
 *          over-long message, refuse while closed, while not connected (offline or reconnecting: never queued), and
 *          while an answer runs or a decision waits; otherwise the trimmed text.
 * Boundary: pure. `maxLength` is configuration (the composer's length, plan section 6: 2,000 for ask, 20,000 for
 *           build), never above the wire's bound. Named for what it does: house rules ban `*Guard` names (ADR 0294
 *           decision 23).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11, 13 and 15); the approved kit plan, sections 4.1 and 6.
 */
import { AssistantClientState } from "#client/enums/assistant-client-state.enum";
import { TransportStatus } from "#client/enums/transport-status.enum";
import type { AssistantSnapshot } from "#client/types/assistant-snapshot.type";
import type { SendCheck } from "#client/types/send-check.type";
import { ASSISTANT_WIRE_LIMITS } from "#contracts/wire/assistant-wire-limits.constant";

/**
 * Whether `text` may be sent now.
 *
 * @example
 * const check = checkSend(draft, client.getSnapshot(), 2000);
 * if (!check.ok) showWhy(check.reason);
 */
export function checkSend(text: string, snapshot: AssistantSnapshot, maxLength: number): SendCheck {
  const trimmed = text.trim();
  if (trimmed === "") return { ok: false, reason: "empty" };
  if (trimmed.length > Math.min(maxLength, ASSISTANT_WIRE_LIMITS.textLength))
    return { ok: false, reason: "too_long" };
  if (snapshot.transport === TransportStatus.Closed) return { ok: false, reason: "closed" };
  if (snapshot.transport !== TransportStatus.Open) return { ok: false, reason: "offline" };
  if (
    snapshot.state === AssistantClientState.Streaming ||
    snapshot.state === AssistantClientState.WaitingDecision
  )
    return { ok: false, reason: "busy" };
  return { ok: true, text: trimmed };
}
