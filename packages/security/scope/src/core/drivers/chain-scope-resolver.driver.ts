/**
 * Stackra file contract:
 * Purpose: `ChainScopeResolverDriver`, the resolver chain the transport asks once per request: the header step, the
 *          token-claim step, the grant step, then the root step, the first answer winning; no answer refuses
 *          `scope_unresolved` (403), so a call never runs with no scope by accident.
 * Boundary: the `ScopeResolver` binding of a service (gen binds it where `@stackra/iam` and `@stackra/scope` are
 *           declared). The order is ADR 0327 decision 7's, with the grant step of its amendment of 2026-12-05 before
 *           the root. It takes the three things its steps read (the tree, the caller's grants, the configuration) and
 *           builds the steps itself, since a step is a driver of the same port and the container resolves a driver
 *           only as its port's binding, never as another driver's dependency. Tenancy places its own step before the
 *           root with a host override that builds it from the same tree and overrides `steps()`. The chain only picks
 *           a scope: it sets no session setting and filters no row. `resolveRequestScope` (`./node`) runs it inside a session over the caller's grants, so row security
 *           bounds every tree read, and the transport passes the answer to the call as its `scope`.
 * Runtime: isomorphic
 * Governing contract: ADR 0327 (decisions 7 and 9, amendment of 2026-12-05); ADR 0142 (drivers behind a port); ADR
 *                     0306 (overrides).
 */
import { Driver } from "@stackra/container";
import type { ScopeRef } from "@stackra/contracts";

import type { ScopeConfig } from "#config/scope.config";
import { ScopeResolver } from "#contracts/index";
import type { GrantedScopes, ScopeRequest, ScopeTree } from "#contracts/index";
import { ClaimScopeResolverDriver } from "#core/drivers/claim-scope-resolver.driver";
import { GrantScopeResolverDriver } from "#core/drivers/grant-scope-resolver.driver";
import { HeaderScopeResolverDriver } from "#core/drivers/header-scope-resolver.driver";
import { RootScopeResolverDriver } from "#core/drivers/root-scope-resolver.driver";
import { ScopeUnresolvedError } from "#core/errors/scope-unresolved.error";

/**
 * Resolves the scope from the first step that answers: the header, the token claim, the one granted scope, then the
 * root.
 *
 * @example
 * const scope = await resolveRequestScope({ actor, header: headers.get(SCOPE_PATH_HEADER) ?? undefined }, ports);
 * await pipeline.execute(type, input, { actor, scope });
 */
export class ChainScopeResolverDriver extends Driver(ScopeResolver) {
  /** The `X-Scope-Path` step. */
  private readonly header: HeaderScopeResolverDriver;

  /** The token-claim step. */
  private readonly claim: ClaimScopeResolverDriver;

  /** The grant step: the caller's one granted scope. */
  private readonly grant: GrantScopeResolverDriver;

  /** The root step. */
  private readonly root: RootScopeResolverDriver;

  /**
   * @param tree - the scope tree every step that reads a node looks it up in.
   * @param granted - the caller's granted scopes, which the header and grant steps read.
   * @param config - the deployment's levels and root, which the root step reads.
   */
  constructor(tree: ScopeTree, granted: GrantedScopes, config: ScopeConfig) {
    super();
    this.header = new HeaderScopeResolverDriver(tree, granted);
    this.claim = new ClaimScopeResolverDriver(tree);
    this.grant = new GrantScopeResolverDriver(granted, tree);
    this.root = new RootScopeResolverDriver(tree, config);
  }

  /**
   * The first step's answer.
   *
   * @throws ScopeUnresolvedError when no step answers.
   */
  async resolve(request: ScopeRequest): Promise<ScopeRef> {
    for (const step of this.steps()) {
      const scope = await step.resolve(request);
      if (scope !== undefined) return scope;
    }
    throw ScopeUnresolvedError.create();
  }

  /** The steps in the order they are asked; an override inserts a step before the root. */
  protected steps(): readonly ScopeResolver[] {
    return [this.header, this.claim, this.grant, this.root];
  }
}
