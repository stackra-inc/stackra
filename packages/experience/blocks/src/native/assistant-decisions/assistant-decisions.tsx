/**
 * Stackra file contract:
 * Purpose: `AssistantDecisions` (native), every decision the run waits on, as native `DecisionCard`s, each disabled
 *          from its press until the server answers or a refusal frees it.
 * Boundary: a block under `AssistantProvider`; the decisions and `decide` come from `useAssistant`, and the pressed
 *           tokens from `pressedTokensOf`, the same per-client store the web widget uses, so a press shows the same on
 *           both. Nothing is drawn while no decision waits.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 15, 23 and 24, amendment of 2026-12-05); STA-3327.
 */
import { AssistantContext, useAssistant } from "@stackra/ai/hooks";
import { Stack } from "@stackra/ui/native";
import { useContext, useSyncExternalStore, type ReactElement } from "react";

import { pressedTokensOf } from "#core/functions/pressed-tokens-of.function";
import { DecisionCard } from "#native/decision-card/decision-card";

/** No pressed token. */
const NO_PRESSED_SET: ReadonlySet<string> = Object.freeze(new Set<string>());

/** The snapshot with no client. */
const NO_PRESSED = (): ReadonlySet<string> => NO_PRESSED_SET;

/** The subscription with no client. */
const NO_SUBSCRIBE = (): (() => void) => () => undefined;

/** The decisions that wait, on a phone. */
export function AssistantDecisions(): ReactElement | null {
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
    <Stack testID="assistant-decisions" gap="md">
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
    </Stack>
  );
}
