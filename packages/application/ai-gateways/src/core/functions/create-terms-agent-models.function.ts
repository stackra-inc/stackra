/**
 * Stackra file contract:
 * Purpose: `createTermsAgentModels(options)`, the host's `AgentModels` (the port `AgentRuntime` asks for each run's
 *          model, with the run's actor) over gateways: it routes the task, then binds the model to the actor's terms
 *          facts resolved on the server (`withTermsFacts`), so every call the assistant server makes through
 *          `AgentRuntime` reaches a fallback chain with facts no client set.
 * Boundary: an object with the shape of `@stackra/ai`'s `AgentModels`; the host binds it in its container. No routing
 *           rule of its own.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 27, 28 and 29).
 */
import type { AgentModels } from "@stackra/ai/contracts";

import { withTermsFacts } from "#core/functions/with-terms-facts.function";
import type { TermsAgentModelsOptions } from "#core/types/terms-agent-models-options.type";
import type { V4Model } from "#core/types/v4-model.type";

/**
 * The host's models, bound to server-resolved terms facts.
 *
 * @example
 * container.bind(AgentModels, createTermsAgentModels({ route, facts: (actor) => termsFactsOf({ actor, ... }) }));
 */
export function createTermsAgentModels(options: TermsAgentModelsOptions): AgentModels {
  return {
    async model(task, actor) {
      const route = options.route(task, actor);
      return withTermsFacts(
        route.driver.model(route.model, route.region) as V4Model,
        await options.facts(actor),
      );
    },
  } as AgentModels;
}
