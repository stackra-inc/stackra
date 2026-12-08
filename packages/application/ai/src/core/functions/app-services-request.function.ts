/**
 * Stackra file contract:
 * Purpose: `appServicesRequest(tier, options)`, the body the hosting platform's app-services AI route takes for one
 *          model call (`{ messages, tier, system?, maxOutputTokens? }`, text only), built from an AI SDK v4 call, with
 *          the warnings for the settings the route does not carry.
 * Boundary: pure. The route carries text turns only, so a file part, a tool call or result, a tool turn or a tool
 *           offered to the model is refused with `UnsupportedFunctionalityError` instead of being dropped (an agent
 *           would otherwise read a model that never calls its tools); reasoning the model wrote earlier is not sent
 *           back. System turns join, in order, into the one `system` instruction. Sampling settings (temperature,
 *           top-p, top-k, penalties, seed, stop sequences, reasoning effort) and a JSON response format are not
 *           carried: each one set is an `unsupported` warning. `maxOutputTokens` above the route's 8192 is lowered
 *           to it with a `compatibility` warning. The platform picks the model for the tier.
 * Runtime: isomorphic
 * Governing contract: ADR 0156 (decision 2: provider drivers); STA-3635 (P5, S13: the app-services model driver).
 */
import { UnsupportedFunctionalityError } from "ai";

import type { AppServicesRequest } from "#core/types/app-services-request.type";
import type { AppServicesWarning } from "#core/types/app-services-warning.type";
import type { LanguageModelV4CallOptions } from "#core/types/language-model-v4-call-options.type";

/** The most output tokens the route takes in one call. */
const MAX_OUTPUT_TOKENS = 8192;

/** The call settings the route does not carry, each warned about when set. */
const SAMPLING = [
  "temperature",
  "topP",
  "topK",
  "presencePenalty",
  "frequencyPenalty",
  "seed",
] as const;

/** Refuses a part the route cannot carry (a declaration, so a call narrows what follows it). */
function unsupported(functionality: string): never {
  throw new UnsupportedFunctionalityError({
    functionality,
    message: `The app-services AI route carries text only; ${functionality} cannot be sent`,
  });
}

/**
 * The route body for one call with `tier`, and the warnings for what it leaves out.
 *
 * @param tier - the platform's model tier from the route row (`fast`, `smart`).
 * @param options - the AI SDK call.
 * @throws UnsupportedFunctionalityError when the call offers tools or holds a part that is not text.
 * @example
 * const { body, warnings } = appServicesRequest("fast", { prompt });
 */
export function appServicesRequest(
  tier: string,
  options: LanguageModelV4CallOptions,
): { readonly body: AppServicesRequest; readonly warnings: readonly AppServicesWarning[] } {
  if ((options.tools?.length ?? 0) > 0) unsupported("tools");
  const warnings: AppServicesWarning[] = [];
  for (const setting of SAMPLING)
    if (options[setting] !== undefined) warnings.push({ type: "unsupported", feature: setting });
  if ((options.stopSequences?.length ?? 0) > 0)
    warnings.push({ type: "unsupported", feature: "stopSequences" });
  if (options.reasoning !== undefined && options.reasoning !== "provider-default")
    warnings.push({ type: "unsupported", feature: "reasoning" });
  if (options.responseFormat?.type === "json")
    warnings.push({
      type: "unsupported",
      feature: "responseFormat",
      details: "JSON output is not enforced; ask for it in the prompt",
    });

  const system: string[] = [];
  const messages: AppServicesRequest["messages"][number][] = [];
  for (const message of options.prompt) {
    if (message.role === "system") {
      system.push(message.content);
      continue;
    }
    if (message.role === "tool") unsupported("tool results");
    const parts: { readonly type: "text"; readonly text: string }[] = [];
    for (const part of message.content) {
      if (part.type === "text") parts.push({ type: "text", text: part.text });
      // Reasoning the model wrote earlier is its own; the route takes the visible conversation only.
      else if (part.type !== "reasoning") unsupported(`${part.type} parts`);
    }
    if (parts.length > 0)
      messages.push({ id: `m${messages.length + 1}`, role: message.role, parts });
  }

  let maxOutputTokens = options.maxOutputTokens;
  if (maxOutputTokens !== undefined && maxOutputTokens > MAX_OUTPUT_TOKENS) {
    warnings.push({
      type: "compatibility",
      feature: "maxOutputTokens",
      details: `lowered to the route's ${MAX_OUTPUT_TOKENS}`,
    });
    maxOutputTokens = MAX_OUTPUT_TOKENS;
  }

  return {
    body: {
      messages,
      tier,
      ...(system.length === 0 ? {} : { system: system.join("\n\n") }),
      ...(maxOutputTokens === undefined ? {} : { maxOutputTokens }),
    },
    warnings,
  };
}
