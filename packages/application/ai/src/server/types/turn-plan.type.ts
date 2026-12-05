/**
 * Stackra file contract:
 * Purpose: `TurnPlan`, what the checks before the model call decide for one turn: run the model, answer with a fixed
 *          answer (its words and sources), refuse the topic, or hand the thread to a human.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 28); the approved kit plan (topic policy, fixed answers, hand-off).
 */

/** One turn's plan. */
export type TurnPlan =
  | { readonly kind: "model" }
  | { readonly kind: "fixed"; readonly text: string; readonly sources: readonly string[] }
  | { readonly kind: "refuse"; readonly intent: string | undefined }
  | { readonly kind: "handoff"; readonly intent: string };
