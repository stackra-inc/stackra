/**
 * Stackra file contract:
 * Purpose: `TermsAgentModelsOptions`, what `createTermsAgentModels` builds the host's `AgentModels` from: the route of
 *          a task for an actor (a gateway or a fallback chain, its model and region), and the actor's terms facts as
 *          the server resolves them (`termsFactsOf`).
 * Boundary: a type only; the route and the facts are the host's, from its route table, identity and scope.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 27 and 29).
 */
import type { ModelProviderDriver } from "@stackra/ai";
import type { Actor } from "@stackra/contracts";

import type { TermsFacts } from "#core/types/terms-facts.type";

/** How the host's models are chosen and bound. */
export interface TermsAgentModelsOptions {
  /** The provider (a fallback chain), model and region of `task` for `actor`. */
  readonly route: (
    task: string,
    actor: Actor,
  ) => { readonly driver: ModelProviderDriver; readonly model: string; readonly region: string };

  /** The actor's terms facts, resolved on the server (`termsFactsOf`). */
  readonly facts: (actor: Actor) => TermsFacts | Promise<TermsFacts>;
}
