/**
 * Stackra file contract:
 * Purpose: `PRESS_RELEASES`, the refusal codes after which a pressed decision or a sent reply may be pressed again,
 *          because the press never took effect: `write_failed`, `rate_limited` and `busy`.
 * Boundary: data only; the same rule as the headless client's own pressed set, so the widget and the client free a
 *           card at the same moment. A refusal frees only the card its `ref` names.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11 and 23, amendment of 2026-12-05: a refusal naming a token frees it).
 */
import { AssistantRefusal } from "@stackra/ai/contracts";

/** The refusals that free the pressed card they name. */
export const PRESS_RELEASES: ReadonlySet<string> = new Set([
  AssistantRefusal.WriteFailed,
  AssistantRefusal.RateLimited,
  AssistantRefusal.Busy,
]);
