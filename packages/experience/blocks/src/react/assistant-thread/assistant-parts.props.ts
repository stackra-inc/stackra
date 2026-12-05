/**
 * Stackra file contract:
 * Purpose: `AssistantPartsProps`, the props of `AssistantParts` in `assistant-parts.tsx`.
 * Boundary: types only.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0538 (decision 10).
 */
import type { UIMessage } from "ai";

/** Props of `AssistantParts`. */
export interface AssistantPartsProps {
  /** One message's parts, in the order they streamed. */
  readonly parts: UIMessage["parts"];
}
