/**
 * Stackra file contract:
 * Purpose: `ClaimScopeResolverDriver`, the second step of the resolver chain: the scope the verified credential names.
 *          That is the scope path claim when the transport has it, else the scope id the verified actor carries
 *          (`actingScopeId`): `actorOf` sets a user's from that same claim (the membership whose path the token names),
 *          and a service's or an API key's comes from its verified principal or key record.
 * Boundary: both inputs come from the verified credential (ADR 0098), so the step checks neither against grants; the
 *           transport runs the chain in a session over the caller's grants (`resolveRequestScope`), where row security
 *           hides every node outside them, so a claim outside every grant finds no node. A malformed claim, an id that
 *           is not a scope id, and a path or id with no visible node pass the request to the next step (`undefined`).
 *           A claim that is present but unusable never falls back to the actor's id: the two would disagree.
 * Runtime: isomorphic
 * Governing contract: ADR 0327 (decision 7, amendment of 2026-12-05); ADR 0098 (the caller comes from the verified
 *                     credential).
 */
import { Driver } from "@stackra/container";
import { actingScopeId, isPublicId } from "@stackra/contracts";
import type { ScopeRef } from "@stackra/contracts";

import { ScopeResolver } from "#contracts/index";
import type { ScopeRequest, ScopeTree } from "#contracts/index";
import { isScopePath } from "#core/functions/is-scope-path.function";

/**
 * The token-claim step.
 *
 * @example
 * await new ClaimScopeResolverDriver(tree).resolve({ actor, claim: "platform.acme" }); // the claim's node
 * await new ClaimScopeResolverDriver(tree).resolve({ actor }); // the node of actor.scopeId, when it has one
 */
export class ClaimScopeResolverDriver extends Driver(ScopeResolver) {
  /** Where the node is looked up. */
  private readonly tree: ScopeTree;

  /**
   * @param tree - the scope tree.
   */
  constructor(tree: ScopeTree) {
    super();
    this.tree = tree;
  }

  /** The node the claim (else the verified actor's scope id) names, or `undefined` when there is none to use. */
  async resolve(request: ScopeRequest): Promise<ScopeRef | undefined> {
    const { claim } = request;
    // A path claim, when the transport passed one, is the token's own word: use it or nothing.
    if (claim !== undefined) return isScopePath(claim) ? this.tree.byPath(claim) : undefined;
    // Otherwise the scope id the verified actor carries: a user's was taken from the same claim by `actorOf`, and an
    // agent's or a service's is its own, else the user's it acts for (`actingScopeId`).
    const id = actingScopeId(request.actor);
    return isPublicId(id, "scp") ? this.tree.node(id) : undefined;
  }
}
