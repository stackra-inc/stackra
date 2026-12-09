/**
 * Stackra file contract:
 * Purpose: `AssistantIdentityContext`, the product's assistant (its mark and its words) as the nearest
 *          `AssistantIdentityProvider` gives it, or none, and then every assistant part keeps the neutral tile and words.
 * Boundary: the context only, in the shared React layer so web and native read the same one; `useAssistantMark` and
 *           `useAssistantText` read it.
 * Runtime: isomorphic
 * Governing contract: ADR 0004 §1 (layer direction); ADR 0507 (decision 4, as amended by STA-3880).
 */
import { createContext } from "react";

import type { AssistantIdentity } from "#contracts/types/assistant-identity.type";

/** The product's assistant of the tree, or `undefined` for the neutral one. */
export const AssistantIdentityContext = createContext<AssistantIdentity | undefined>(undefined);
