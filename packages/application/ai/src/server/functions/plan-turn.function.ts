/**
 * Stackra file contract:
 * Purpose: `planTurn(text, options)`, the topic checks before any model call: `routeIntent` names the request's intent,
 *          then a fixed answer for it is sent as written (no model), a hand-off topic goes to a human, a refused topic
 *          is refused, and with an allow-list only its topics reach the model.
 * Boundary: no text is stored or logged here. A fixed answer's words come in the person's locale, else the product's
 *           default language, else the first one written. Without intents every turn runs the model.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 28 and 31); the approved kit plan (topic policy, fixed answers, hand-off).
 */
import { routeIntent } from "#core/functions/route-intent.function";
import type { TurnPlan } from "#server/types/turn-plan.type";
import type { TurnPlanOptions } from "#server/types/turn-plan-options.type";

/**
 * The plan of one turn.
 *
 * @example
 * const plan = await planTurn(message.text, { config, intents, locale: caller.locale });
 * if (plan.kind === "model") await runtime.stream(agent, text, call);
 */
export async function planTurn(text: string, options: TurnPlanOptions): Promise<TurnPlan> {
  const { config } = options;
  if (options.intents === undefined || options.intents.length === 0) return { kind: "model" };
  const intent = await routeIntent(text, options.intents, options.intentOptions);
  const { fixedAnswers, topics } = config.server.persona;
  const fixed =
    intent === undefined ? undefined : fixedAnswers.find((each) => each.match === intent);
  if (fixed !== undefined) {
    const words: Readonly<Record<string, string>> = fixed.answer;
    const locale = options.locale ?? config.public.identity.languages.default;
    const chosen =
      words[locale] ??
      words[locale.split("-")[0] ?? locale] ??
      words[config.public.identity.languages.default] ??
      Object.values(words)[0] ??
      "";
    return { kind: "fixed", text: chosen, sources: fixed.sources ?? [] };
  }
  if (intent !== undefined && topics.handoff.includes(intent)) return { kind: "handoff", intent };
  if (intent !== undefined && topics.refuse.includes(intent)) return { kind: "refuse", intent };
  if (topics.allowed !== undefined && (intent === undefined || !topics.allowed.includes(intent)))
    return { kind: "refuse", intent };
  return { kind: "model" };
}
