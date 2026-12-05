/**
 * Stackra file contract:
 * Purpose: `resolveCallerScope(container, actor, requested)`, the one place every server transport asks for the scope
 *          a verified caller acts in (STA-3274): `serveGuardedCall` and `serveTypedCall` (every generated endpoint and
 *          every hand-written caller of them) through `servedCallOptions`, and any transport that is not a plain
 *          request: a socket's `hello` or sign-in ticket (the assistant server's `AssistantCaller.scope`), a realtime
 *          subscribe token, an MCP gateway's tool call, an AI run's `ToolCallContext.scope`. Each passes the verified
 *          actor and the scope path its client asked for, if any, and gets the same answer and the same refusal.
 * Boundary: the scope comes from `resolveRequestScope` of `@stackra/scope/node` over the container's bound
 *           `ScopeResolver` (the chain: the requested path checked against the caller's grants, the verified token's
 *           scope, the caller's one granted scope, the root when granted), run inside a session over the caller's
 *           grants, whose answer must sit inside a grant and inside the scope the caller's credential names, both
 *           checked in code. `requested` is untrusted, exactly like `X-Scope-Path`: the chain's header step accepts it only at
 *           or below a granted path. No answer is the chain's `scope_unresolved` refusal (403), never `undefined`, so a
 *           caller never acts with no scope by accident. `undefined` means only "nothing to resolve": an anonymous
 *           visitor (its tenant is the one the edge signed; it holds no grant), an API key (its scope id and scopes are
 *           the key's own, which IAM checks by `keyCovers`), or a container that binds no chain (a service that does
 *           not declare both `@stackra/iam` and `@stackra/scope`, whose calls keep IAM's own reading of the caller's
 *           node). A transport must never resolve a scope another way: a copy would drift from the chain.
 * Runtime: node
 * Governing contract: ADR 0327 (decision 7 and its amendment of 2026-12-05); ADR 0098 (the actor and its claim from
 *                     the verified credential); `.agents/rules/tenancy.md` (point 4: the one client scope input).
 */
import type { Container } from "@stackra/container";
import { ActorKind } from "@stackra/contracts";
import type { Actor, ScopeRef } from "@stackra/contracts";
import { Database } from "@stackra/database";
import { GrantedScopes, ScopeResolver, ScopeTree } from "@stackra/scope/contracts";
import { resolveRequestScope } from "@stackra/scope/node";

/**
 * The scope `actor` acts in, or `undefined` when the caller has none to resolve.
 *
 * @param container - the call's (or the connection's) container.
 * @param actor - the verified caller.
 * @param requested - the scope path the client asked for (`X-Scope-Path`, a socket message's field); untrusted.
 * @throws ScopeUnresolvedError when the chain finds no scope inside the caller's grants (403 `scope_unresolved`).
 * @example
 * // a socket transport, once the connection's caller is verified
 * const scope = await resolveCallerScope(container, actor, hello.scopePath);
 * server.accept(ws, { caller: { actor, ...(scope === undefined ? {} : { scope }) } });
 */
export async function resolveCallerScope(
  container: Pick<Container, "get" | "has">,
  actor: Actor,
  requested?: string,
): Promise<ScopeRef | undefined> {
  // An anonymous visitor and an API key have no grants to resolve from: both act as they always did.
  if (actor.kind === ActorKind.Anonymous || actor.kind === ActorKind.ApiClient) return undefined;
  // A service without the chain keeps IAM's own reading of the caller's node.
  if (!container.has(ScopeResolver)) return undefined;
  return resolveRequestScope(
    { actor, ...(requested === undefined ? {} : { header: requested }) },
    {
      resolver: container.get(ScopeResolver),
      // the chain's header step needs the same port, so a bound chain always has it
      granted: container.get(GrantedScopes),
      // the chain reads the same tree, so a bound chain always has it; it keeps the answer in the caller's own scope
      tree: container.get(ScopeTree),
      ...(container.has(Database) ? { database: container.get(Database) } : {}),
    },
  );
}
