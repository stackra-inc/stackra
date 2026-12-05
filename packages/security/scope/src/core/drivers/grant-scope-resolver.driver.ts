/**
 * Stackra file contract:
 * Purpose: `GrantScopeResolverDriver`, the grant step of the resolver chain, asked after the header and the claim and
 *          before the root: the one scope the caller holds grants in, when it holds grants in exactly one. A caller
 *          whose token names no scope and who sends no `X-Scope-Path` then acts where it is granted, with no guess.
 * Boundary: reads `GrantedScopes` (the caller's unexpired grants, or those of the user it acts for) and the tree, never
 *           the request. No grant and grants in several scopes both pass the request on (`undefined`): with several,
 *           the client must choose one with `X-Scope-Path`, which the header step checks against the same grants, so
 *           the chain never picks one of them for it. The grant's node is read from the tree and answered only when
 *           the tree still holds it at the grant's path: a node moved since the snapshot was written (a stale path,
 *           which may now name another node's subtree) passes the request on, so no session ever opens on a stale
 *           path (security review L1). The answer is the tree's node as a plain reference.
 * Runtime: isomorphic
 * Governing contract: ADR 0327 (decision 7, amendment of 2026-12-05: the grant step); ADR 0208 (decisions 1 and 2:
 *                     grants inherit downward and expire); STA-3274 (review L1).
 */
import { Driver } from "@stackra/container";
import type { ScopeRef } from "@stackra/contracts";

import { ScopeResolver } from "#contracts/index";
import type { GrantedScopes, ScopeRequest, ScopeTree } from "#contracts/index";

/**
 * The grant step.
 *
 * @example
 * await new GrantScopeResolverDriver(granted, tree).resolve({ actor }); // { id: "scp_…", path: "platform.acme" }
 */
export class GrantScopeResolverDriver extends Driver(ScopeResolver) {
  /** Where the caller holds grants. */
  private readonly granted: GrantedScopes;

  /** Where the grant's node is checked against its current path. */
  private readonly tree: ScopeTree;

  /**
   * @param granted - the caller's granted scopes.
   * @param tree - the scope tree.
   */
  constructor(granted: GrantedScopes, tree: ScopeTree) {
    super();
    this.granted = granted;
    this.tree = tree;
  }

  /**
   * The caller's one granted scope, or `undefined` when it holds grants in none or in several, or when the tree no
   * longer holds that node at the grant's path.
   */
  async resolve(request: ScopeRequest): Promise<ScopeRef | undefined> {
    const grants = await this.granted.of(request.actor);
    // `GrantedScopes` lists each node once, but a driver may not: count distinct nodes, not entries.
    const ids = new Set(grants.map((grant) => grant.id));
    const [only] = grants;
    if (ids.size !== 1 || only === undefined) return undefined;
    const node = await this.tree.node(only.id);
    return node?.path === only.path ? { id: node.id, path: node.path } : undefined;
  }
}
