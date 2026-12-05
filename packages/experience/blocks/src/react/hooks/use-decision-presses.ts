/**
 * Stackra file contract:
 * Purpose: `useDecisionPresses()`, what both assistants' decision lists share: the decisions the run waits on, the
 *          tokens pressed and not yet answered, and `press`, which sends a decision and marks its token pressed when
 *          the client took it.
 * Boundary: a React hook with no DOM, so the web and native `AssistantDecisions` both use it (ADR 0004 §1). The
 *           pressed tokens live in `pressedTokensOf`, one store per client, so a press survives a re-render and a
 *           refusal that frees the press (write failed, rate limited, busy) clears it again.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 15, 23 and 24, amendment of 2026-12-05); STA-3327.
 */
import type { DecisionAnswer, DecisionRequest } from "@stackra/ai/contracts";
import { AssistantContext, useAssistant } from "@stackra/ai/hooks";
import { useContext, useSyncExternalStore } from "react";

import { pressedTokensOf } from "#core/functions/pressed-tokens-of.function";

/** No pressed token. */
const NO_PRESSED_SET: ReadonlySet<string> = Object.freeze(new Set<string>());

/** The snapshot with no client. */
const NO_PRESSED = (): ReadonlySet<string> => NO_PRESSED_SET;

/** The subscription with no client. */
const NO_SUBSCRIBE = (): (() => void) => () => undefined;

/**
 * The waiting decisions and their presses.
 *
 * @returns the decisions, the pressed tokens and `press`.
 * @example
 * const { decisions, pressed, press } = useDecisionPresses();
 */
export function useDecisionPresses(): {
  readonly decisions: readonly DecisionRequest[];
  readonly pressed: ReadonlySet<string>;
  readonly press: (answer: DecisionAnswer) => boolean;
} {
  const { decisions, decide } = useAssistant();
  const client = useContext(AssistantContext)?.client;
  const store = client === undefined ? undefined : pressedTokensOf(client);
  const pressed = useSyncExternalStore(
    store?.subscribe ?? NO_SUBSCRIBE,
    store?.snapshot ?? NO_PRESSED,
    store?.snapshot ?? NO_PRESSED,
  );
  return {
    decisions,
    pressed,
    press: (answer: DecisionAnswer): boolean => {
      const sent = decide(answer);
      if (sent) store?.press(answer.token);
      return sent;
    },
  };
}
