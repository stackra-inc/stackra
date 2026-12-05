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
import { Stack } from "@stackra/ui/native";
import type { ReactElement } from "react";

import { useDecisionPresses } from "#react/hooks/use-decision-presses";
import { DecisionCard } from "#native/decision-card/decision-card";

/** The decisions that wait, on a phone. */
export function AssistantDecisions(): ReactElement | null {
  const { decisions, pressed, press } = useDecisionPresses();
  if (decisions.length === 0) return null;
  return (
    <Stack testID="assistant-decisions" gap="md">
      {decisions.map((decision) => (
        <DecisionCard
          key={decision.token}
          decision={decision}
          isPending={pressed.has(decision.token)}
          onDecide={press}
        />
      ))}
    </Stack>
  );
}
