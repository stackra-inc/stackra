/**
 * Stackra file contract:
 * Purpose: `runController(container, type, actor, request, call)`, the one way a generated adapter (Encore and
 *          Workers) answers a raw `Controller`: it reads the guard the class declared in `Controller({ ... })` and
 *          enforces it before `handle` runs (STA-3980 F1).
 *          - `public: { reason }`: `handle(request)` runs as it always did; the controller checks its own credential.
 *          - `permission` (and `actors`, default `[ActorKind.User]`): the caller's kind must be listed (an anonymous
 *            caller of a controller that does not list `ActorKind.Anonymous` is 401, any other unlisted kind 403); the
 *            caller's scope is resolved from the verified credential (`servedCallOptions`, as for an action); the bound
 *            `AccessControl` must allow the permission there (403 otherwise); then `handle` runs inside the call's
 *            `CallIsolation` (read-only for GET and HEAD), so its database reads see the caller's tenant and scope only.
 *          - neither: refused 403. Gen refuses such a class (`controller_unguarded`) and the type does not compile, so
 *            this only meets a class that bypassed both; it fails closed.
 * Boundary: fails closed like the action pipeline: a guarded controller in an app that binds no `AccessControl` is an
 *           error (500), never an allowed call. Without a bound `CallIsolation` the handler runs as it is (as an action
 *           does), and a tenant-scoped model still fails closed in it. The isolation transaction ends when `handle`
 *           returns its `Response`: a streamed body that reads the database after that must open its own scoped read.
 *           The refusals are the generic ones (`ForbiddenError`, `UnauthenticatedError`), carrying no reason; the
 *           serve function maps them to their status. Imports only worker-safe modules, so the Workers target uses it
 *           too.
 * Runtime: node
 * Governing contract: ADR 0294 (amendment of 2026-12-09: guarded raw controllers); ADR 0138 (as amended: the
 *                     permission step fails closed); ADR 0495 (decisions 1 and 2: the call's isolation); ADR 0327
 *                     (amendment of 2026-12-05: the served call's scope); STA-3980.
 */
import { AccessControl, CallIsolation } from "@stackra/actions/contracts";
import type { CallDescriptor } from "@stackra/actions/contracts";
import { kindOf } from "@stackra/container";
import type { Container } from "@stackra/container";
import { ActorKind, ApiArea, actingScopeId } from "@stackra/contracts";
import type { Actor } from "@stackra/contracts";
import { ForbiddenError, UnauthenticatedError } from "@stackra/errors";

import type { Controller } from "#server/bases/controller.base";
import { servedCallOptions } from "#server/functions/served-call-options.function";
import type { KeyCallOptions } from "#server/types/key-call-options.type";
import type { ServedCallOptions } from "#server/types/served-call-options.type";

/** The actor kinds a permission-guarded controller admits when it lists none. */
const DEFAULT_ACTORS: readonly string[] = [ActorKind.User];

/** The methods that only read: their isolation transaction is opened read-only. */
const READ_METHODS: ReadonlySet<string> = new Set(["GET", "HEAD"]);

/** The areas a path's first segment may name; any other path is in the `app` area. */
const AREAS: ReadonlySet<string> = new Set(Object.values(ApiArea) as string[]);

/** The guard a controller class declared, read from its kind record. */
interface DeclaredGuard {
  readonly permission?: unknown;
  readonly actors?: unknown;
  readonly public?: unknown;
}

/** The area of `path`: its first segment when that names one (`/admin/...`), else `app`. */
function areaOf(path: string): ApiArea {
  const first = path.split("/")[1] ?? "";
  return (AREAS.has(first) ? first : ApiArea.App) as ApiArea;
}

/** Whether `guard` is a public marker with a non-empty reason. */
function isPublic(guard: DeclaredGuard): boolean {
  const marker = guard.public as { readonly reason?: unknown } | undefined;
  return typeof marker?.reason === "string" && marker.reason.trim().length > 0;
}

/**
 * Answers one raw request with the controller `type`, behind the guard it declared.
 *
 * @param container - the call's request container; `AccessControl`, `CallIsolation` and the scope chain are read here.
 * @param type - the controller class, bound in the container.
 * @param actor - the verified caller (`serveGuardedCall`'s actor: from the credential, else an anonymous visitor).
 * @param request - the guarded request, carrying the exact body bytes.
 * @param call - an API key's call options, when the caller came with one.
 * @throws UnauthenticatedError when an anonymous caller reaches a controller that needs a session.
 * @throws ForbiddenError when the caller's kind is not listed, its permission is not held, or the class has no guard.
 * @throws Error when the controller is permission-guarded and the app binds no `AccessControl`.
 * @example
 * execute: (container, _input, actor, request, call) => runController(container, OrderStreamController, actor, request, call),
 */
export async function runController(
  container: Pick<Container, "get" | "has">,
  type: abstract new (...args: never[]) => Controller,
  actor: Actor,
  request: Request,
  call: ServedCallOptions | undefined,
): Promise<Response> {
  const controller = (): Controller => container.get(type as never);
  const guard = (kindOf(type)?.options ?? {}) as DeclaredGuard;
  const permission = typeof guard.permission === "string" ? guard.permission : undefined;
  if (permission === undefined || permission.length === 0) {
    // A public controller reads its own credential; one with no guard at all is never served.
    if (isPublic(guard)) return controller().handle(request);
    throw ForbiddenError.create();
  }

  const actors = Array.isArray(guard.actors) ? (guard.actors as string[]) : DEFAULT_ACTORS;
  if (!actors.includes(actor.kind)) {
    // A visitor without a session is asked to sign in; a signed-in caller of the wrong kind is simply refused.
    if (actor.kind === ActorKind.Anonymous) throw UnauthenticatedError.create();
    throw ForbiddenError.create();
  }

  // The scope a signed-in caller acts in, resolved from its verified credential exactly as an action's is.
  // A raw call is handed the API key's options only (`serveGuardedCall` skips the scope step for it), so `call` is
  // the key's options or nothing; the scope is resolved here instead.
  const served = await servedCallOptions(
    container,
    actor,
    request,
    call as KeyCallOptions | undefined,
  );
  const scopeId = actingScopeId(actor);
  const descriptor: CallDescriptor = Object.freeze({
    callId: globalThis.crypto.randomUUID(),
    type,
    kind: READ_METHODS.has(request.method.toUpperCase()) ? "query" : "action",
    key: `controller.${type.name}`,
    permission,
    actor,
    ...(scopeId === undefined ? {} : { scopeId, branchScopeId: scopeId }),
    ...(served?.scope === undefined ? {} : { scope: served.scope }),
    area: areaOf(new URL(request.url).pathname),
    ...(served?.sandbox === true ? { sandbox: true as const } : {}),
    ...(served?.origin === undefined ? {} : { origin: served.origin }),
    ...(served?.credential === undefined ? {} : { credential: served.credential }),
  });

  // Fails closed, as the pipeline's permission step does: no driver is an error, never an allowed call.
  if (!container.has(AccessControl))
    throw new Error(
      `${type.name} declares permission "${permission}"; bind an AccessControl driver (@stackra/iam)`,
    );
  await container.get(AccessControl).require(descriptor);

  // The handler's reads run in the caller's isolation, so a tenant row of another tenant is never visible to it.
  if (!container.has(CallIsolation)) return controller().handle(request);
  return container
    .get(CallIsolation)
    .run(actor, served?.scope, () => controller().handle(request), {
      readOnly: descriptor.kind === "query",
    });
}
