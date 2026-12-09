/**
 * Stackra file contract:
 * Purpose: `servedCallOptions(container, actor, request, options)`, the scope step of every served HTTP call:
 *          `serveGuardedCall` and `serveTypedCall` run it after the caller is verified and before the call, so every
 *          generated endpoint and every hand-written caller of them gets it. It resolves the scope a signed-in user,
 *          agent or service acts in and adds it to the call options, so `CallIsolation` opens the call's session on
 *          that scope and IAM checks the permission there. Without it a tenant caller's call ran with no granted path,
 *          IAM could not see the caller's own node, and every tenant-scoped call was refused 403 (STA-3274).
 * Boundary: a request-shaped wrapper over `resolveCallerScope`, the one shared resolution: it reads only the request's
 *           `X-Scope-Path` header and passes it as the requested path, which the chain accepts only inside the
 *           caller's grants. It never reads a body or a path parameter. No answer is the chain's `scope_unresolved`
 *           refusal (403), thrown inside the serve function's refusal mapping, so the call never runs with no scope by
 *           accident. An anonymous visitor, an API key and a service that binds no chain get `options` back as they
 *           were; an API key's options are never touched. The person's verified assurance (`CallAuthenticator`'s,
 *           STA-3978) is added as it was verified, so the pipeline's step-up check measures it.
 * Runtime: node
 * Governing contract: ADR 0327 (decision 7 and its amendment of 2026-12-05); ADR 0098 (the actor and its claim from
 *                     the verified credential); ADR 0495 (decision 1: the call's isolation); `.agents/rules/tenancy.md`
 *                     (point 4: the one client header).
 */
import type { CallAssurance } from "@stackra/actions/contracts";
import type { Container } from "@stackra/container";
import type { Actor } from "@stackra/contracts";
import { SCOPE_PATH_HEADER } from "@stackra/scope";

import { resolveCallerScope } from "#server/functions/resolve-caller-scope.function";
import type { KeyCallOptions } from "#server/types/key-call-options.type";
import type { ServedCallOptions } from "#server/types/served-call-options.type";

/**
 * The call options of a served call: `options` and, for a signed-in user, agent or service, its resolved scope.
 *
 * @param container - the call's request container.
 * @param actor - the verified caller.
 * @param request - the request as received (only its `X-Scope-Path` header is read).
 * @param options - an API key's call options, when the caller is a key.
 * @param assurance - the verified assurance of the person behind the call, when the credential carried one.
 * @throws ScopeUnresolvedError when the chain finds no scope inside the caller's grants (403 `scope_unresolved`).
 * @example
 * // inside serveGuardedCall, once the caller is verified
 * const served = await servedCallOptions(options.container, actor, guarded, call);
 * await options.execute(input, actor, guarded, served);
 */
export async function servedCallOptions(
  container: Pick<Container, "get" | "has">,
  actor: Actor,
  request: Request,
  options: KeyCallOptions | undefined,
  assurance?: CallAssurance,
): Promise<ServedCallOptions | undefined> {
  const scope = await resolveCallerScope(
    container,
    actor,
    request.headers.get(SCOPE_PATH_HEADER) ?? undefined,
  );
  if (scope === undefined && assurance === undefined) return options;
  return {
    ...options,
    ...(scope === undefined ? {} : { scope }),
    ...(assurance === undefined ? {} : { assurance }),
  };
}
