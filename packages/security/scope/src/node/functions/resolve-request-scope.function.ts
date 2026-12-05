/**
 * Stackra file contract:
 * Purpose: `resolveRequestScope(request, ports)`, how a transport turns one authenticated request into the scope its
 *          call acts in: it reads the caller's granted scopes, asks the resolver chain inside a scope session over
 *          exactly those scopes, then checks the answer itself before returning it. The answer is the call's
 *          `CallOptions.scope`.
 * Boundary: over four ports only (`ScopeResolver`, `GrantedScopes`, `ScopeTree` and, when the service has one,
 *           `Database`); it never trusts the header (the header step checks it against the same grants). Two rules
 *           hold in code, whatever the chain answered and whatever the database enforces (security review M1, M2):
 *           1. **Inside a grant.** The answer must equal a granted path or sit below one (`isWithinScope`), so the
 *              root, a claim, a header or a host step's answer outside every grant is refused even with no database
 *              (a memory tree) or a connection that bypasses row security. No grant refuses everything: no grant never
 *              means every scope (`.agents/rules/tenancy.md`, point 3).
 *           2. **Inside the caller's verified scope.** A caller whose credential names a scope (`actingScopeId`: a
 *              user's token, an agent's or a service's own or its user's) may act only at or below that node. The node
 *              is read by its verified id in a session over the root label of the answer, rolled back once read, since
 *              the grants session hides a grant's ancestors (a member granted at a branch of the tenant its token
 *              names); an id the tree does not hold refuses. So a
 *              tenant's member never acts in another tenant, even with a platform-level grant in its snapshot or in a
 *              service without `@stackra/tenancy`'s isolation check. A platform caller (no scope in its credential) is
 *              bounded by rule 1 alone, by design.
 *           With a database the chain runs inside `Database.withScope(grants)`, so row security also bounds every
 *           tree read; the session ends with the read, and the call's own isolation is opened later by `CallIsolation`
 *           with the answer. Every refusal is `ScopeUnresolvedError` (`scope_unresolved`, 403), the chain's own, so a
 *           call never runs with no scope by accident; a store or database that fails throws its own error (500).
 * Runtime: node
 * Governing contract: ADR 0327 (decision 7 and its amendment of 2026-12-05); ADR 0098 (the caller and its claim come
 *                     from the verified credential); ADR 0495 (decision 2: settings are transaction-local);
 *                     `.agents/rules/tenancy.md` (points 3 and 4); STA-3274 (review M1, M2).
 */
import { actingScopeId, isPublicId } from "@stackra/contracts";
import type { PublicId, ScopeRef } from "@stackra/contracts";

import type { ScopeEntry, ScopeRequest } from "#contracts/index";
import { ScopeUnresolvedError } from "#core/errors/scope-unresolved.error";
import { isWithinScope } from "#core/functions/is-within-scope.function";
import type { RequestScopePorts } from "#node/types/request-scope-ports.type";

/**
 * The scope `request` acts in.
 *
 * @throws ScopeUnresolvedError when no step answers, or the answer sits outside every grant or outside the caller's
 *         verified scope.
 * @example
 * const scope = await resolveRequestScope(
 *   { actor, header: request.headers.get(SCOPE_PATH_HEADER) ?? undefined },
 *   { resolver: container.get(ScopeResolver), granted: container.get(GrantedScopes), tree, database },
 * );
 * await pipeline.execute(CreateNoteAction, input, { actor, scope });
 */
export async function resolveRequestScope(
  request: ScopeRequest,
  ports: RequestScopePorts,
): Promise<ScopeRef> {
  const { resolver, granted, database } = ports;
  // Read once: the session grants exactly these scopes, and rule 1 checks the answer against them.
  const grants = await granted.of(request.actor);
  const resolve = async (): Promise<ScopeRef> => {
    // A chain may answer `undefined` only through a host's own driver; the shipped chain throws instead.
    const scope = await resolver.resolve(request);
    if (scope === undefined) throw ScopeUnresolvedError.create();
    // Rule 1: inside a grant, in code, so it holds without row security.
    if (!grants.some((grant) => isWithinScope(scope.path, grant.path)))
      throw ScopeUnresolvedError.create();
    return { id: scope.id, path: scope.path };
  };
  const scope =
    database === undefined ? await resolve() : await database.withScope(grants, resolve);
  // Rule 2: inside the scope the caller's credential names, when it names one.
  const own = actingScopeId(request.actor);
  if (own === undefined) return scope;
  const home = isPublicId(own, "scp") ? await homeOf(own, scope, ports) : undefined;
  if (home === undefined || !isWithinScope(scope.path, home.path))
    throw ScopeUnresolvedError.create();
  return scope;
}

/** Thrown inside the home read to roll its session back; never leaves `homeOf`. */
const ROLL_BACK = Symbol("roll back the home read");

/**
 * The node the caller's credential names. With a database it is read in a session over the root label of the answer's
 * path, rolled back once read: the grants session hides an ancestor of a grant (a member granted at a branch whose
 * token names its tenant), and the id is the verified credential's, so this one read of `scope_nodes` may see the
 * whole tree. Rolling back keeps the root-label settings from outliving the read inside a running transaction.
 */
async function homeOf(
  id: PublicId<"scp">,
  scope: ScopeRef,
  ports: RequestScopePorts,
): Promise<ScopeEntry | undefined> {
  const { tree, database } = ports;
  if (database === undefined) return tree.node(id);
  const root = { id: scope.id, path: scope.path.split(".")[0] ?? scope.path };
  let answer: { readonly node: ScopeEntry | undefined } | undefined;
  try {
    await database.withScope(root, async () => {
      answer = { node: await tree.node(id) };
      throw ROLL_BACK;
    });
  } catch (error) {
    if (answer === undefined) throw error;
  }
  return answer?.node;
}
