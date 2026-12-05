/**
 * Stackra file contract:
 * Purpose: `resolveRequestScope(request, ports)`, how a transport turns one authenticated request into the scope its
 *          call acts in: it reads the caller's granted scopes, then asks the resolver chain inside a scope session over
 *          exactly those scopes, so every tree read the chain makes (the header's node, the claim's node, the root) is
 *          bounded by row security to the nodes the caller is granted. The answer is the call's `CallOptions.scope`.
 * Boundary: over three ports only (`ScopeResolver`, `GrantedScopes` and, when the service has one, `Database`); it
 *           decides nothing itself and never trusts the header (the header step checks it against the same grants).
 *           No grant is an empty session, which shows no node, so the chain finds nothing and refuses: no grant never
 *           means every scope (`.agents/rules/tenancy.md`, point 3). Without a `Database` (a memory tree) the chain
 *           runs as it is, since there is no row security to bound it. The session is the one `withScope` opens and
 *           ends with the read: nothing it sets outlives it, and the call's own isolation is opened later by
 *           `CallIsolation` with the answer. An unresolved request throws `ScopeUnresolvedError` (`scope_unresolved`,
 *           403), the chain's own refusal, so a call never runs with no scope by accident.
 * Runtime: node
 * Governing contract: ADR 0327 (decision 7 and its amendment of 2026-12-05); ADR 0098 (the caller and its claim come
 *                     from the verified credential); ADR 0495 (decision 2: settings are transaction-local);
 *                     `.agents/rules/tenancy.md` (points 3 and 4).
 */
import type { ScopeRef } from "@stackra/contracts";

import type { ScopeRequest } from "#contracts/index";
import { ScopeUnresolvedError } from "#core/errors/scope-unresolved.error";
import type { RequestScopePorts } from "#node/types/request-scope-ports.type";

/**
 * The scope `request` acts in.
 *
 * @throws ScopeUnresolvedError when no step of the chain answers inside the caller's grants.
 * @example
 * const scope = await resolveRequestScope(
 *   { actor, header: request.headers.get(SCOPE_PATH_HEADER) ?? undefined },
 *   { resolver: container.get(ScopeResolver), granted: container.get(GrantedScopes), database },
 * );
 * await pipeline.execute(CreateNoteAction, input, { actor, scope });
 */
export async function resolveRequestScope(
  request: ScopeRequest,
  ports: RequestScopePorts,
): Promise<ScopeRef> {
  const { resolver, granted, database } = ports;
  // A chain may answer `undefined` only through a host's own driver; the shipped chain throws instead. Either way the
  // caller gets the chain's refusal, never a call with no scope.
  const resolve = async (): Promise<ScopeRef> => {
    const scope = await resolver.resolve(request);
    if (scope === undefined) throw ScopeUnresolvedError.create();
    return { id: scope.id, path: scope.path };
  };
  if (database === undefined) return resolve();
  // The session grants the caller's scopes only, read once here; the header step reads them again for its own check.
  const scopes = await granted.of(request.actor);
  return database.withScope(scopes, resolve);
}
