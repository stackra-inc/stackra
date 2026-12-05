/**
 * Stackra file contract:
 * Purpose: `TurnPlanOptions`, what `planTurn` decides with: the persona's topics and fixed answers, the product's
 *          intents (keys with phrases), the intent router's options, and the person's locale.
 * Boundary: a type only; every list is configuration (`persona.topics`, `persona.fixedAnswers`) or the product's intent
 *           table, never a rule in code.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 28 and 31).
 */
import type { AssistantConfig } from "#contracts/config/assistant-config.type";
import type { Intent } from "#core/types/intent.type";
import type { RouteIntentOptions } from "#core/types/route-intent-options.type";

/** How a turn is planned. */
export interface TurnPlanOptions {
  /** The effective configuration. */
  readonly config: AssistantConfig;

  /** The product's intents; without them every turn runs the model. */
  readonly intents?: readonly Intent[] | undefined;

  /** The intent router's options (its model, for a request no phrase matches). */
  readonly intentOptions?: RouteIntentOptions | undefined;

  /** The person's locale, for a fixed answer's words. */
  readonly locale?: string | undefined;
}
