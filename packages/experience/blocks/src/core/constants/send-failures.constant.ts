/**
 * Stackra file contract:
 * Purpose: `SEND_FAILURES`, the refusals that mean a send never reached the run (write failed, busy, rate limited,
 *          over budget, mode not offered, invalid message), so the composer puts its text back in the box.
 * Boundary: a constant; the web and native `AssistantComposer` both read it, so a lost send is restored alike.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 15, amendment of 2026-12-05: `refused` carries `ref`); ADR 0305 (rules 10 and
 *                     12: one declaration per file).
 */
import { AssistantRefusal } from "@stackra/ai/contracts";

/** The refusals that return a send's text to the box. */
export const SEND_FAILURES: ReadonlySet<string> = new Set([
  AssistantRefusal.WriteFailed,
  AssistantRefusal.Busy,
  AssistantRefusal.RateLimited,
  AssistantRefusal.OverBudget,
  AssistantRefusal.ModeNotOffered,
  AssistantRefusal.InvalidMessage,
]);
