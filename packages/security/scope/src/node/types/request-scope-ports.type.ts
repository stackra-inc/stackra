/**
 * Stackra file contract:
 * Purpose: `RequestScopePorts`, what `resolveRequestScope` reads to resolve one request's scope: the resolver chain,
 *          the caller's granted scopes and, when the service has one, its database.
 * Boundary: a type only. The ports are the bound ones of the call's container; the transport passes them and never a
 *           driver of its own, so a host's override of the chain is the one that runs.
 * Runtime: node
 * Governing contract: ADR 0327 (decision 7 and its amendment of 2026-12-05); ADR 0142 (drivers behind a port).
 */
import type { Database } from "@stackra/database";

import type { GrantedScopes, ScopeResolver } from "#contracts/index";

/**
 * The ports of one resolution.
 *
 * @example
 * const ports: RequestScopePorts = { resolver: container.get(ScopeResolver), granted: container.get(GrantedScopes) };
 */
export interface RequestScopePorts {
  /** The resolver chain (`ChainScopeResolverDriver`, or a host's override of it). */
  readonly resolver: ScopeResolver;

  /** Where the caller holds grants; the chain's session grants exactly these scopes. */
  readonly granted: GrantedScopes;

  /** The service's database, whose `withScope` bounds the chain's tree reads; absent for a memory tree. */
  readonly database?: Database;
}
