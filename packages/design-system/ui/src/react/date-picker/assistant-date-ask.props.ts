/**
 * Stackra file contract:
 * Purpose: `AssistantDateAskProps`, the props of the internal `AssistantDateAsk` in `assistant-date-ask.tsx`.
 * Boundary: types only.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0507.
 */
import type { CalendarDate } from "@internationalized/date";

import type { AssistantSlot } from "#contracts/types/assistant-slot.type";

/** Props of the natural-language date box. */
export interface AssistantDateAskProps {
  /** The slot `useAssistant` returned for the date box. */
  readonly slot: AssistantSlot;
  /** True for a range ("last month"). */
  readonly isRange: boolean;
  /** The day words count from. */
  readonly today: CalendarDate;
  /** Called with the day, or the range's ends, once applied. */
  readonly onPick: (start: CalendarDate, end: CalendarDate | undefined) => void;
}
