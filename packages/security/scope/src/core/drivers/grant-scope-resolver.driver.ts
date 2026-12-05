/**
 * Stackra file contract:
 * Purpose: `GrantScopeResolverDriver`, the grant step of the resolver chain, asked after the header and the claim and
 *          before the root: the one scope the caller holds grants in, when it holds grants in exactly one. A caller
 *          whose token names no scope and who sends no `X-Scope-Path` then acts where it is granted, with no guess.
 * Boundary: reads `GrantedScopes` only (the caller's unexpired grants, or those of the user it acts for), never the
 *           request. No grant and grants in several scopes both pass the request on (`undefined`): with several, the
 *           client must choose one with `X-Scope-Path`, which the header step checks against the same grants, so the
 *           chain never picks one of them for it. The grant's own scope reference is answered as the snapshot holds
 *           it (the IAM service writes it from the tree), so this step reads no node.
 * Runtime: isomorphic
 * Governing contract: ADR 0327 (decision 7, amendment of 2026-12-05: the grant step); ADR 0208 (decisions 1 and 2:
 *                     grants inherit downward and expire).
 */
import { Driver } from "@stackra/container";
import type { ScopeRef } from "@stackra/contracts";

import { ScopeResolver } from "#contracts/index";
import type { GrantedScopes, ScopeRequest } from "#contracts/index";

/**
 * The grant step.
 *
 * @example
 * await new GrantScopeResolverDriver(granted).resolve({ actor }); // { id: "scp_…", path: "platform.acme" } for one grant
 */
export class GrantScopeResolverDriver extends Driver(ScopeResolver) {
  /** Where the caller holds grants. */
  private readonly granted: GrantedScopes;

  /**
   * @param granted - the caller's granted scopes.
   */
  constructor(granted: GrantedScopes) {
    super();
    this.granted = granted;
  }

  /** The caller's one granted scope, or `undefined` when it holds grants in none or in several. */
  async resolve(request: ScopeRequest): Promise<ScopeRef | undefined> {
    const grants = await this.granted.of(request.actor);
    // `GrantedScopes` lists each node once, but a driver may not: count distinct nodes, not entries.
    const ids = new Set(grants.map((grant) => grant.id));
    const [only] = grants;
    return ids.size === 1 && only !== undefined ? { id: only.id, path: only.path } : undefined;
  }
}
