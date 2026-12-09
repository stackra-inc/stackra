/**
 * Stackra file contract:
 * Purpose: `AssistantStatus`, the one state set every assistant part shares: idle, working (shimmer, Stop), ready (a draft to review)
 *          and error (Try again).
 * Boundary: the values only; `useAssistantTask` moves between them.
 * Runtime: isomorphic
 * Governing contract: ADR 0507 (Ask AI: AI slots in the design system).
 */
/** The states of one assistant task. */
// shortcut: a frozen tuple until @stackra/contracts ships Enum.of here (ADR 0128).
export const AssistantStatus = Object.freeze(["idle", "working", "ready", "error"] as const);

/** One state of an assistant task. */
export type AssistantStatus = (typeof AssistantStatus)[number];
