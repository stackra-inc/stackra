/**
 * Stackra file contract:
 * Purpose: `serveTypedCall`, the one path every generated typed Encore endpoint (`encore.endpoints.mode: Typed`) runs
 *          its call through, in a fixed order: run every request guard on the request Encore received (method, URL and
 *          headers; its body was parsed by Encore), take the actor the host app's own auth handler verified (mapped
 *          from its auth data by the generated adapter), refuse a call with none unless it lists the anonymous actor
 *          (then a new anonymous visitor, in the tenant the edge signed when it did; but a call that presented a
 *          credential, an `Authorization` or `Stackra-On-Behalf-Of` header or any auth data, with no signed-in actor
 *          is the generic 401 as in the raw mode, never anonymous: STA-2947), refuse an API key (an `api_client`
 *          actor, or auth data holding a field of `TYPED_KEY_FIELDS` or the host's `keyFields`), refuse an actor whose tenant
 *          differs from the one the edge signed, resolve a signed-in caller's scope (`servedCallOptions` over the shared
 *          `resolveCallerScope`, STA-3274), run the call, and answer its output as JSON data with the
 *          `Cache-Control` value the generated adapter sends as its `Header<"Cache-Control">` field, or a refusal as
 *          Encore's error code with the raw adapter's status and the refusal's RFC 9457 problem details (`problemOf`,
 *          with the call's correlation id), which the adapter throws as the `APIError`'s details. Given a
 *          `reporter`, an error that is not a refusal is reported once, with the correlation id, and answered as the
 *          `internal` problem, as the raw adapter's `answerFailure` does (ADR 0232 amendment of 2026-12-09).
 * Boundary: never reads a credential: the auth data comes only from Encore's auth handler (`getAuthData()`), so the
 *           tenant is the one that handler resolved, never a body field, a path parameter or a header. A guard failure
 *           and a missing actor are one generic `request_refused` (401 or 403) that names no check, like the raw
 *           adapter; a rate-limited refusal keeps its problem details (429). Any other error is reported and answered
 *           `internal` when the adapter passes its `reporter`, and propagates for Encore (500) when it does not. No
 *           user token is held for forwarding: the credential was verified by the host's handler, not
 *           `CallAuthenticator`, so ADR 0209's forwarding never starts here. The request is marked in
 *           `TYPED_EDGE_REQUESTS` before the guards run, so the edge guard verifies the Worker's header-only signature
 *           (STA-2946: identity headers, host, request id, timestamp, method, path; replay and age refused as for raw
 *           mode); without one it falls back to the body signature, which fails for any body, since this request has
 *           none. A
 *           `stream: true` action has no typed endpoint (gen refuses it), so a stream or `Response` output is a bug.
 *           A typed call cannot carry an API key's scopes or sandbox flag (the adapter passes no credential, origin or
 *           sandbox to the call), so a key is refused with the generic 403, never run as its user with the scopes
 *           dropped; a host whose auth data marks a key otherwise names the field in `encore.endpoints.actor.keyFields`.
 *           Every answer names its `Cache-Control` (ADR 0325 rule 22): `private, no-store` for a verified actor or a
 *           signed-in request (`apiCacheControl`), and `no-store` for an anonymous one, since a typed endpoint states
 *           no cache profile and Encore's generated client requires a declared response header on every answer.
 * Runtime: node
 * Governing contract: ADR 0327 (amendment of 2026-12-05: the served call's scope, resolved inside the call's refusal
 *                     mapping, so an unresolved one is the `scope_unresolved` envelope); ADR 0237 (STA-2934 note:
 *                     typed endpoints behind the app's auth handler); ADR 0437 (server-check
 *                     order; STA-2946 note: header-only signing for typed routes); ADR 0457 (request guards); ADR 0098 (the actor from the credential); ADR 0140.
 */
import { kindOf } from "@stackra/container";
import { ActorKind, actingScopeId, mintPublicId } from "@stackra/contracts";
import type { Actor } from "@stackra/contracts";
import { ErrorKind, isRefusal, problemOf, RateLimitedError, reportOnce } from "@stackra/errors";
import type { ProblemSource, Refusal } from "@stackra/errors";

import { ENCORE_ERROR_CODES } from "#server/constants/encore-error-codes.constant";
import { TYPED_EDGE_REQUESTS } from "#server/constants/typed-edge-requests.constant";
import { TYPED_KEY_FIELDS } from "#server/constants/typed-key-fields.constant";
import { apiCacheControl } from "#server/functions/api-cache-control.function";
import { servedCallOptions } from "#server/functions/served-call-options.function";
import { VERIFIED_EDGE_SCOPE } from "#server/constants/verified-edge-scope.constant";
import type { TypedCallAnswer } from "#server/types/typed-call-answer.type";
import type { TypedCallOptions } from "#server/types/typed-call-options.type";

/** The `Cache-Control` of a verified actor's answer, whatever the request carried (ADR 0325 rule 22). */
const PRIVATE_NO_STORE = "private, no-store";

/** The forwarded user token's header, which the raw mode verifies beside a service bearer (ADR 0209 amendment). */
const ON_BEHALF_OF_HEADER = "stackra-on-behalf-of";

/** The `Cache-Control` of an anonymous answer no rule makes private: a typed endpoint states no cache profile. */
const NO_STORE = "no-store";

/**
 * The answer of a refusal, or of a refusal source a transport raises without an instance: its kind's Encore code and
 * the problem details (status, title and docs link from the one error table) with the call's correlation id.
 */
function answerOf(
  source: Refusal | ProblemSource,
  correlationId: string | undefined,
): TypedCallAnswer {
  const problem = problemOf(source, correlationId === undefined ? {} : { correlationId });
  return {
    ok: false,
    code: ENCORE_ERROR_CODES[problem.kind],
    status: problem.status,
    envelope: problem,
  };
}

/** The one answer of a refused call: no detail on which check failed, and no correlation id either. */
function refused(status: 401 | 403): TypedCallAnswer {
  const kind = status === 401 ? ErrorKind.Unauthenticated : ErrorKind.Forbidden;
  return answerOf({ kind, code: "request_refused", retryable: false }, undefined);
}

/** Whether `authData` holds a field that marks an API key, or a credential carrying scopes or a sandbox flag. */
function carriesKey(authData: unknown, keyFields: readonly string[]): boolean {
  if (typeof authData !== "object" || authData === null) return false;
  const fields = authData as Readonly<Record<string, unknown>>;
  return [...TYPED_KEY_FIELDS, ...keyFields].some(
    (field) =>
      Object.hasOwn(fields, field) && fields[field] !== undefined && fields[field] !== null,
  );
}

/**
 * Whether the call presented a credential: a header the raw mode verifies (`Authorization`, `Stackra-On-Behalf-Of`),
 * or any auth data at all, which the host's auth handler returns only for a credential it accepted.
 */
function presentsCredential(request: Request, authData: unknown): boolean {
  return (
    request.headers.has("authorization") ||
    request.headers.has(ON_BEHALF_OF_HEADER) ||
    (authData !== undefined && authData !== null)
  );
}

/** `value` as JSON sends it: a date as its ISO string, a class instance as its own fields, `undefined` fields dropped. */
function wireOf(value: unknown): unknown {
  // oxlint-disable-next-line unicorn/prefer-structured-clone -- reason: the JSON round trip is the point (a Date becomes its ISO string, as Response.json sends it); structuredClone keeps the Date
  return JSON.parse(JSON.stringify(value)) as unknown;
}

/**
 * Runs one call of a typed Encore endpoint through the guards, the verified actor and the call itself.
 *
 * @throws a non-refusal error of a guard or the call (as a rejection), for Encore's 500, when no `reporter` is given;
 *         a TypeError when the call answers a stream or a `Response`, which a typed endpoint cannot send.
 * @example
 * const answer = await serveTypedCall({ request, actor, anonymous: false, action, guard, execute });
 * if (!answer.ok) throw new APIError(answer.code as ErrCode, String(answer.envelope["code"]), undefined, answer.envelope);
 */
export async function serveTypedCall(options: TypedCallOptions): Promise<TypedCallAnswer> {
  const { reporter } = options;
  if (reporter === undefined) return serve(options);
  try {
    return await serve(options);
  } catch (error) {
    // Reported once here, with the id the client holds; the client reads the `internal` problem, never the error.
    // `reportOnce`, so `handlers.run` around this call never reports it a second time (STA-3953).
    reportOnce(
      reporter,
      error,
      options.correlationId === undefined ? {} : { correlationId: options.correlationId },
    );
    return answerOf({ kind: ErrorKind.Internal }, options.correlationId);
  }
}

/** The call itself: guards, actor, scope, execution, in the fixed order. */
async function serve(options: TypedCallOptions): Promise<TypedCallAnswer> {
  const { request, correlationId } = options;
  // Encore parsed the body, so the edge guard may check this request by the header-only signature (STA-2946).
  TYPED_EDGE_REQUESTS.add(request);
  try {
    await options.guard(request);
  } catch (error) {
    if (!isRefusal(error)) throw error;
    if (isRefusal(error, RateLimitedError)) return answerOf(error, correlationId);
    return refused(error.kind === ErrorKind.Unauthenticated ? 401 : 403);
  }

  // `credentials: "ignore"`: the auth data is never used, so the call runs anonymous or not at all
  const ignored = kindOf(options.action)?.options["credentials"] === "ignore";
  const verified = ignored ? undefined : options.actor;
  // Fail closed (STA-2934): a typed call cannot carry an API key's scopes or sandbox, so a key never runs as its user.
  if (
    !ignored &&
    (verified?.kind === ActorKind.ApiClient ||
      carriesKey(options.authData, options.keyFields ?? []))
  )
    return refused(403);
  // Set by the edge guard above only for a verified signature; a raw tenant header never counts.
  const signedScope = VERIFIED_EDGE_SCOPE.get(request);
  let actor: Actor;
  if (verified !== undefined && verified.kind !== ActorKind.Anonymous) {
    // The auth data's tenant wins; a signed host tenant that differs means the credential was sent to another host.
    const tokenScope = actingScopeId(verified);
    if (signedScope !== undefined && tokenScope !== undefined && tokenScope !== signedScope)
      return refused(403);
    actor = verified;
  } else if (!ignored && presentsCredential(request, options.authData)) {
    // As the raw mode (STA-2947): a presented credential is verified or refused, never downgraded to anonymous. Encore
    // runs an `auth: false` endpoint without auth data when the host's handler rejects the credential as
    // `Unauthenticated` (or returns none), and auth data that maps to no signed-in actor verified nobody.
    return refused(401);
  } else if (options.anonymous) {
    // A visitor's tenant is the host's, and only when the edge signed it (ADR 0437); unsigned, there is none.
    actor = {
      kind: ActorKind.Anonymous,
      id: mintPublicId("anon"),
      ...(signedScope === undefined ? {} : { scopeId: signedScope }),
    };
  } else {
    return refused(401);
  }

  let output: unknown;
  try {
    // A signed-in caller acts in its resolved scope (STA-3274); an anonymous visitor's options stay empty.
    output = await options.execute(
      actor,
      await servedCallOptions(options.container, actor, request, undefined),
    );
  } catch (error) {
    if (!isRefusal(error)) throw error;
    return answerOf(error, correlationId);
  }
  if (output instanceof ReadableStream || output instanceof Response)
    throw new TypeError(
      "a typed Encore endpoint answers JSON only; a streaming or raw call needs the raw mode",
    );
  // ADR 0325 r22: a verified actor's answer carries tenant data, so it is private whatever the request carried (an
  // auth handler may read its credential from elsewhere than a header or a cookie); a signed-in request is private too.
  const cacheControl =
    actor.kind === ActorKind.Anonymous
      ? (apiCacheControl(request, new Response(null)) ?? NO_STORE)
      : PRIVATE_NO_STORE;
  // The wire form a raw adapter sends (`Response.json`): dates as ISO strings, schema instances as plain data.
  return { ok: true, output: output === undefined ? undefined : wireOf(output), cacheControl };
}
