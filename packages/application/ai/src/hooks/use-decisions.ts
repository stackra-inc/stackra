/**
 * Stackra file contract:
 * Purpose: `useDecisions()`, the decisions waiting for the person and the way to answer them (approve, change with a
 *          note, or reject).
 * Boundary: a React hook with no DOM. The list comes only from the server's run state through the client snapshot,
 *           so a replay never shows a decision twice (ADR 0538 decision 23).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 15, 23 and 24).
 */
import { useSyncExternalStore } from "react";

import type { DecisionAnswer } from "#contracts/wire/decision-answer.type";
import type { DecisionRequest } from "#contracts/wire/decision-request.type";
import { useAssistantContext } from "#hooks/use-assistant-context";

/**
 * The waiting decisions.
 *
 * @example
 * const { decisions, decide } = useDecisions();
 * decide({ token: decisions[0].token, decision: "approve" });
 */
export function useDecisions(): {
  readonly decisions: readonly DecisionRequest[];
  readonly decide: (answer: DecisionAnswer) => boolean;
} {
  const { client } = useAssistantContext();
  const snapshot = useSyncExternalStore(client.subscribe, client.getSnapshot, client.getSnapshot);
  return { decisions: snapshot.decisions, decide: (answer) => client.decide(answer) };
}
