/**
 * Stackra file contract:
 * Purpose: `resolveRequestScope(request, ports)`, how a transport turns one authenticated request into the scope its
 *          call acts in: it reads the caller's granted scopes, settles them against the current tree, asks the
 *          resolver chain inside a scope session over exactly those scopes, then checks the answer itself before
 *          returning it. The answer is the call's `CallOptions.scope`.
 * Boundary: over four ports only (`ScopeResolver`, `GrantedScopes`, `ScopeTree` and, when the service has one,
 *           `Database`). The grants are settled first (security review R2): each grant's node is read by its id and
 *           its current tree path replaces the snapshot's, and a grant whose node the tree no longer holds is dropped,
 *           so a moved node's old path never opens a session or passes a check. Then these rules hold in code,
 *           whatever the chain answered and whatever the database enforces:
 *           1. **Inside a grant, as a real node** (review M1, R3). The answer must equal a granted path or sit below
 *              one (`isWithinScope`), and the tree must hold the answer's id at the answer's path, so the root, a
 *              claim, a header or a host step's answer outside every grant, or an id paired with another node's path,
 *              is refused even with no database (a memory tree) or a connection that bypasses row security. No grant
 *              refuses everything: no grant never means every scope (`.agents/rules/tenancy.md`, point 3).
 *           2. **Inside the caller's verified scope** (review M2). A caller whose credential names a scope
 *              (`actingScopeId`: a user's token, an agent's or a service's own or its user's) may act only at or below
 *              that node, read by its verified id; an id the tree does not hold refuses. So a tenant's member never
 *              acts in another tenant, even with a platform-level grant in its snapshot or in a service without
 *              `@stackra/tenancy`'s isolation check. A platform caller (no scope in its credential) is bounded by
 *              rule 1 alone, by design.
 *           3. **A requested scope is served or refused, never moved** (review R1, ADR 0327's note of 2026-12-05). A
 *              request that names a scope (`X-Scope-Path`, a socket's requested path) acts in exactly that node or is
 *              refused: a header outside every grant, for a node that does not exist, or that the chain did not answer
 *              is never dropped and served in another scope, so a stale console selection or a revoked grant never
 *              writes into the wrong branch. Every such case is the same refusal, so it reveals nothing about which
 *              scopes exist.
 *           Grant nodes and the caller's own node are read in a session over their path's root label, rolled back
 *           once read: the grants session hides a grant's ancestors, and the ids come from the snapshot and the
 *           verified credential. With a database the chain runs inside `Database.withScope(grants)`, so row security
 *           also bounds every tree read; the call's own isolation is opened later by `CallIsolation` with the answer.
 *           Every refusal is `ScopeUnresolvedError` (`scope_unresolved`, 403), so a call never runs with no scope by
 *           accident; a store or database that fails throws its own error (500).
 * Runtime: node
 * Governing contract: ADR 0327 (decision 7, its amendment and its note of 2026-12-05); ADR 0098 (the caller and its
 *                     claim come from the verified credential); ADR 0495 (decision 2: settings are
 *                     transaction-local); `.agents/rules/tenancy.md` (points 3 and 4); STA-3274 (review M1, M2,
 *                     R1, R2, R3).
 */
import { actingScopeId, isPublicId } from "@stackra/contracts";
import type { ScopeRef } from "@stackra/contracts";

import type { ScopeEntry, ScopeRequest } from "#contracts/index";
import { ScopeUnresolvedError } from "#core/errors/scope-unresolved.error";
import { isWithinScope } from "#core/functions/is-within-scope.function";
import type { RequestScopePorts } from "#node/types/request-scope-ports.type";

/** Thrown inside a tree read to roll its session back; never leaves `readAtRoot`. */
const ROLL_BACK = Symbol("roll back the tree read");

/**
 * The scope `request` acts in.
 *
 * @throws ScopeUnresolvedError when no step answers, or the answer sits outside every grant, is not the tree's node,
 *         sits outside the caller's verified scope, or is not the scope the request named.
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
  const { resolver, granted, tree, database } = ports;
  // R2: the grants as the tree holds them now, read once; the session and rule 1 use exactly these.
  const grants = await currentGrants(await granted.of(request.actor), ports);
  const requested = request.header?.trim();
  const resolve = async (): Promise<ScopeRef> => {
    // A chain may answer `undefined` only through a host's own driver; the shipped chain throws instead.
    const scope = await resolver.resolve(request);
    if (scope === undefined) throw ScopeUnresolvedError.create();
    // Rule 3: a named scope is the answer or the call is refused, never moved elsewhere.
    if (requested !== undefined && requested !== "" && scope.path !== requested)
      throw ScopeUnresolvedError.create();
    // Rule 1: inside a grant, in code, so it holds without row security.
    if (!grants.some((grant) => isWithinScope(scope.path, grant.path)))
      throw ScopeUnresolvedError.create();
    // Rule 1 (R3): the answer is the tree's node, its id at its path, read inside the grants session.
    const node = await tree.node(scope.id);
    if (node?.path !== scope.path) throw ScopeUnresolvedError.create();
    return { id: node.id, path: node.path };
  };
  const scope =
    database === undefined ? await resolve() : await database.withScope(grants, resolve);
  // Rule 2: inside the scope the caller's credential names, when it names one.
  const own = actingScopeId(request.actor);
  if (own === undefined) return scope;
  const [home] = isPublicId(own, "scp")
    ? await readAtRoot(scope, ports, async () => [await tree.node(own)])
    : [undefined];
  if (home === undefined || !isWithinScope(scope.path, home.path))
    throw ScopeUnresolvedError.create();
  return scope;
}

/**
 * The caller's grants as the tree holds them now (review R2): each grant's node read by its id, its current path in
 * place of the snapshot's, each node once; a grant whose node the tree no longer holds is dropped.
 */
async function currentGrants(
  grants: readonly ScopeRef[],
  ports: RequestScopePorts,
): Promise<readonly ScopeRef[]> {
  // grouped by root label, each group read in one session over that root, keyed by the group's first grant
  const byRoot = new Map<string, ScopeRef[]>();
  for (const grant of grants) {
    const root = rootLabel(grant.path);
    byRoot.set(root, [...(byRoot.get(root) ?? []), grant]);
  }
  const current = new Map<string, ScopeRef>();
  for (const group of byRoot.values()) {
    const [first] = group;
    if (first === undefined) continue;
    // one read session per root label, each a rolled-back read of `scope_nodes` only
    // oxlint-disable-next-line no-await-in-loop -- reason: one session per root label, and a caller's grants span one or two
    const nodes = await readAtRoot(first, ports, () =>
      Promise.all(group.map((grant) => ports.tree.node(grant.id))),
    );
    for (const node of nodes)
      if (node !== undefined) current.set(node.id, { id: node.id, path: node.path });
  }
  return [...current.values()];
}

/** The first label of `path`: the root of the tree it sits in. */
function rootLabel(path: string): string {
  return path.split(".")[0] ?? path;
}

/**
 * What `read` answers, read in a session over the root label of `at`'s path and rolled back once read, so the
 * root-label settings never outlive it, even inside a running transaction. Without a database, `read` runs as it is.
 */
async function readAtRoot(
  at: ScopeRef,
  ports: RequestScopePorts,
  read: () => Promise<readonly (ScopeEntry | undefined)[]>,
): Promise<readonly (ScopeEntry | undefined)[]> {
  const { database } = ports;
  if (database === undefined) return read();
  const root = { id: at.id, path: rootLabel(at.path) };
  let answer: { readonly nodes: readonly (ScopeEntry | undefined)[] } | undefined;
  try {
    await database.withScope(root, async () => {
      answer = { nodes: await read() };
      throw ROLL_BACK;
    });
  } catch (error) {
    if (answer === undefined) throw error;
  }
  return answer?.nodes ?? [];
}
