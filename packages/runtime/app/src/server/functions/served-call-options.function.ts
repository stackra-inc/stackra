/**
 * Stackra file contract:
 * Purpose: `servedCallOptions(container, actor, request, options)`, the scope step of every generated endpoint (raw and
 *          typed): after the caller is verified and before the action pipeline runs, it resolves the scope a signed-in
 *          user, agent or service acts in and adds it to the call options, so `CallIsolation` opens the call's session
 *          on that scope and IAM checks the permission there. Without it a tenant caller's call ran with no granted
 *          path, IAM could not see the caller's own node, and every tenant-scoped call was refused 403 (STA-3274).
 * Boundary: the scope comes from `resolveRequestScope` of `@stackra/scope/node` over the container's bound
 *           `ScopeResolver` (the chain: the `X-Scope-Path` header checked against the caller's grants, the verified
 *           token's scope, the caller's one granted scope, the root when granted), run inside a session over the
 *           caller's grants. It never trusts the header alone and never reads a body or a path parameter. No answer
 *           is the chain's `scope_unresolved` refusal (403), thrown inside the endpoint's refusal mapping, so the call
 *           never runs with no scope by accident. Unchanged, as before: an anonymous visitor (its tenant is the one the
 *           edge signed; it holds no grant) and an API key (its scope id and scopes are the key's own, which IAM checks
 *           by `keyCovers`, so a key with no IAM grant still works); a service that binds no `ScopeResolver` (one that
 *           does not declare both `@stackra/iam` and `@stackra/scope`), whose calls keep IAM's own reading. An API
 *           key's `options` are passed through untouched.
 * Runtime: node
 * Governing contract: ADR 0327 (decision 7 and its amendment of 2026-12-05); ADR 0098 (the actor and its claim from
 *                     the verified credential); ADR 0495 (decision 1: the call's isolation); `.agents/rules/tenancy.md`
 *                     (point 4: the one client header).
 */
import type { Container } from "@stackra/container";
import { ActorKind } from "@stackra/contracts";
import type { Actor } from "@stackra/contracts";
import { Database } from "@stackra/database";
import { SCOPE_PATH_HEADER } from "@stackra/scope";
import { GrantedScopes, ScopeResolver } from "@stackra/scope/contracts";
import { resolveRequestScope } from "@stackra/scope/node";

import type { KeyCallOptions } from "#server/types/key-call-options.type";
import type { ServedCallOptions } from "#server/types/served-call-options.type";

/**
 * The call options of a served call: `options` and, for a signed-in user, agent or service, its resolved scope.
 *
 * @param container - the call's request container.
 * @param actor - the verified caller.
 * @param request - the request as received (only its `X-Scope-Path` header is read).
 * @param options - an API key's call options, when the caller is a key.
 * @throws ScopeUnresolvedError when the chain finds no scope inside the caller's grants (403 `scope_unresolved`).
 * @example
 * // the generated `answerCall` of stackra-encore/<member>/http.ts
 * execute: async (input, actor, guarded, options) =>
 *   call.execute(container, input, actor, guarded, await servedCallOptions(container, actor, guarded, options)),
 */
export async function servedCallOptions(
  container: Pick<Container, "get" | "has">,
  actor: Actor,
  request: Request,
  options: KeyCallOptions | undefined,
): Promise<ServedCallOptions | undefined> {
  // An anonymous visitor acts in the tenant the edge signed and holds no grant; an API key acts in its own scope with
  // its own scopes. Neither has a scope to resolve from grants, so both run as they did.
  if (actor.kind === ActorKind.Anonymous || actor.kind === ActorKind.ApiClient) return options;
  // A service without the chain (no @stackra/iam or no @stackra/scope) keeps IAM's own reading of the caller's node.
  if (!container.has(ScopeResolver)) return options;
  const header = request.headers.get(SCOPE_PATH_HEADER);
  const scope = await resolveRequestScope(
    { actor, ...(header === null ? {} : { header }) },
    {
      resolver: container.get(ScopeResolver),
      // the chain's header step needs the same port, so a bound chain always has it
      granted: container.get(GrantedScopes),
      ...(container.has(Database) ? { database: container.get(Database) } : {}),
    },
  );
  return { ...options, scope };
}
