/**
 * Stackra file contract:
 * Purpose: `AssistantContext`, where the AI module puts the `AssistantSlot` the components' Assistant parts read.
 * Boundary: the context only, in the shared React layer so web and native read the same one. Empty (`null`) when no AI
 *           module is installed: then no assistant part draws.
 * Runtime: isomorphic
 * Governing contract: ADR 0507 (decision 3: @stackra/ui stays AI-free); ADR 0004 §1.
 */
import { createContext } from "react";

import type { AssistantSlot } from "#contracts/types/assistant-slot.type";

/** The assistant slot of the tree, or `null` with no AI module. */
export const AssistantContext = createContext<AssistantSlot | null>(null);
