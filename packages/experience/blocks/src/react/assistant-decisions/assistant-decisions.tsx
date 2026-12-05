/**
 * Stackra file contract:
 * Purpose: `AssistantDecisions`, the decisions waiting for the person, each as a `DecisionCard`, answered through the
 *          client: a pressed card waits (its buttons disabled) until the run state drops it, and a refusal that names
 *          its token (`write_failed`, `rate_limited`, `busy`) frees it to be pressed again.
 * Boundary: a block under `AssistantProvider`. The list comes only from the server's run state (`useAssistant`), so a
 *           replay never shows a decision twice (ADR 0538 decision 23); nothing is drawn while none waits. A refusal
 *           frees only the card its `ref` names, every time it arrives (a second `write_failed` frees it again), and a
 *           refusal of something else leaves every card as it is: the same rule as the client's own pressed set. The
 *           pressed tokens live in the client's shared store (`pressedTokensOf`), so a remount keeps them.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 15, 23 and 24, amendment of 2026-12-05: a refusal naming a token frees it).
 */
import { AssistantContext, useAssistant } from "@stackra/ai/hooks";
import { useContext, useSyncExternalStore, type ReactElement } from "react";

import { pressedTokensOf } from "#core/functions/pressed-tokens-of.function";
import type { AssistantDecisionsProps } from "#react/assistant-decisions/assistant-decisions.props";
import { DecisionCard } from "#react/decision-card/decision-card";

/** No pressed token, outside a provider. */
const NO_PRESSED_SET: ReadonlySet<string> = Object.freeze(new Set<string>());

/** The snapshot outside a provider. */
const NO_PRESSED = (): ReadonlySet<string> => NO_PRESSED_SET;

/** The subscription outside a provider: nothing to hear. */
const NO_SUBSCRIBE = (): (() => void) => () => undefined;

/** The decisions waiting for the person. */
export function AssistantDecisions({ className }: AssistantDecisionsProps): ReactElement | null {
  const { decisions, decide } = useAssistant();
  const client = useContext(AssistantContext)?.client;
  const store = client === undefined ? undefined : pressedTokensOf(client);
  const pressed = useSyncExternalStore(
    store?.subscribe ?? NO_SUBSCRIBE,
    store?.snapshot ?? NO_PRESSED,
    store?.snapshot ?? NO_PRESSED,
  );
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
            if (sent) store?.press(answer.token);
            return sent;
          }}
        />
      ))}
    </div>
  );
}
