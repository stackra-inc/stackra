/**
 * Stackra file contract:
 * Purpose: `AssistantContext`, the React context `AssistantProvider` fills and the assistant hooks read.
 * Boundary: a React context with no default value: a hook outside the provider throws, never runs on a missing
 *           client. React only, no DOM, so it serves web and React Native alike (ADR 0538 decision 14).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 14).
 */
import { createContext } from "react";

import type { AssistantContextValue } from "#hooks/assistant-provider/assistant-context-value.type";

/** The assistant context; `null` outside `AssistantProvider`. */
export const AssistantContext = createContext<AssistantContextValue | null>(null);
