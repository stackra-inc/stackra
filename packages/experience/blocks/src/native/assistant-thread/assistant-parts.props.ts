/**
 * Stackra file contract:
 * Purpose: `AssistantPartsProps`, the props of the native `AssistantParts` in `assistant-parts.tsx`.
 * Boundary: types only; the component and the `./native/assistant` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0538 (decision 10).
 */
import type { UIMessage } from "ai";

/** Props of the native `AssistantParts`. */
export interface AssistantPartsProps {
  /** One message's AI SDK parts, in order. */
  readonly parts: UIMessage["parts"];
}
