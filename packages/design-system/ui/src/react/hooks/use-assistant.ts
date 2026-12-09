/**
 * Stackra file contract:
 * Purpose: `useAssistant(scope)`, the assistant slot a part may use where it sits: the slot when the AI module is installed and
 *          The assistant is on for the screen and field, else `null` (the part then draws no assistant control).
 * Boundary: reads `AssistantContext`; the on/off answer is the slot's (workspace, screen and field settings, ADR 0507 decision
 *           5). A part whose kind never gets AI (password, PIN, money…) does not call it.
 * Runtime: isomorphic
 * Governing contract: ADR 0507 (decisions 1, 3 and 5).
 */
import { useContext } from "react";

import type { AssistantScope } from "#contracts/types/assistant-scope.type";
import type { AssistantSlot } from "#contracts/types/assistant-slot.type";
import { AssistantContext } from "#react/hooks/assistant-context";

/**
 * The slot, when the assistant is on here.
 *
 * @example
 * const assistant = useAssistant({ field: name }, ai !== false);
 */
export function useAssistant(scope: AssistantScope = {}, isWanted = true): AssistantSlot | null {
  const slot = useContext(AssistantContext);
  return slot !== null && isWanted && slot.isEnabled(scope) ? slot : null;
}
