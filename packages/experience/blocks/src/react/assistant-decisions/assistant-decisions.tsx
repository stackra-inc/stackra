/**
 * Stackra file contract:
 * Purpose: `AssistantDecisions`, the decisions waiting for the person, each as a `DecisionCard`, answered through the
 *          client: a pressed card waits (its buttons disabled) until the run state drops it, and a refusal frees it to
 *          be pressed again.
 * Boundary: a block under `AssistantProvider`. The list comes only from the server's run state (`useAssistant`), so a
 *           replay never shows a decision twice (ADR 0538 decision 23); nothing is drawn while none waits.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 15, 23 and 24, amendment of 2026-12-05: a refusal frees the card).
 */
import { useAssistant } from "@stackra/ai/hooks";
import { useState, type ReactElement } from "react";

import type { AssistantDecisionsProps } from "#react/assistant-decisions/assistant-decisions.props";
import { DecisionCard } from "#react/decision-card/decision-card";

/** The decisions waiting for the person. */
export function AssistantDecisions({ className }: AssistantDecisionsProps): ReactElement | null {
  const { decisions, decide, refusal } = useAssistant();
  // The pressed tokens, kept with the refusal seen when they were pressed: a new refusal (expired, used, a failed
  // write) frees every pressed card, so the person may answer again.
  const [own, setOwn] = useState<{
    readonly tokens: ReadonlySet<string>;
    readonly refusal: unknown;
  }>(() => ({
    tokens: new Set(),
    refusal,
  }));
  const pressed = own.refusal === refusal ? own.tokens : new Set<string>();
  if (decisions.length === 0) return null;
  return (
    <div
      data-slot="assistant-decisions"
      className={["grid gap-3", className].filter(Boolean).join(" ")}
    >
      {decisions.map((decision) => (
        <DecisionCard
          key={decision.token}
          decision={decision}
          isPending={pressed.has(decision.token)}
          onDecide={(answer) => {
            const sent = decide(answer);
            if (sent) setOwn({ tokens: new Set([...pressed, answer.token]), refusal });
            return sent;
          }}
        />
      ))}
    </div>
  );
}
