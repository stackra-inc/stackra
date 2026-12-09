/**
 * Stackra file contract:
 * Purpose: `encoreTypedBridge`, the typed-mode part of a service's generated `stackra-encore/<member>/http.ts`
 *          (STA-2934): the imports and the `answerTyped(call)` function every typed action and query endpoint answers
 *          through. It rebuilds the request Encore received from `currentRequest()` (method, path and query, headers;
 *          Encore splits a `Cookie` header, so it is joined back with `; `) as a body-less Fetch `Request`, maps the
 *          app's verified auth data (`getAuthData()` of `~encore/auth`, also handed to `serveTypedCall` as `authData`
 *          with the configured `keyFields`, so an API key is refused, never run with its scopes dropped; which the service's tsconfig maps to Encore's `encore.gen/`) to the actor with the service's configured
 *          `encore.endpoints.actor` function (imported as `hostActorOf`), or reads its `actor` field when none is
 *          configured, lets the path parameters win over the parsed input, and runs `serveTypedCall` inside
 *          `app.handlers.run` with the call's `container`, over which it resolves a signed-in caller's scope inside its
 *          grants (STA-3274); the output is answered with `serveTypedCall`'s `Cache-Control` value in its
 *          `cacheControl` field, which the endpoint's answer type declares as `Header<"Cache-Control">`, so Encore sends
 *          it as the header (ADR 0325 rule 22: `private, no-store` for every authenticated answer); a refusal is thrown
 *          as Encore's `APIError`, its code from `ENCORE_ERROR_CODES`, its message the refusal code and its RFC 9457
 *          problem details (with the call's correlation id) as its details, which `fromProblem` lifts back out on the
 *          client; an error that is not a refusal is reported once to `app.reporter` with the correlation id and
 *          thrown as the `internal` problem, never as itself (ADR 0232 amendment of 2026-12-09).
 * Boundary: pure; writes text only. The generated function reads no credential header and no tenant header: the
 *           actor and its tenant come only from the auth data the app's auth handler returned, which Encore runs
 *           before the endpoint (`auth: true`), or whenever a credential is presented (`auth: false`). The one
 *           client header the call reads is `X-Scope-Path`, and only through `serveTypedCall`'s scope step, which
 *           accepts it inside the caller's grants alone.
 * Runtime: isomorphic
 * Governing contract: ADR 0237 (STA-2934 note: typed endpoints behind the app's auth handler); ADR 0098 (the actor
 *                     from the credential); ADR 0295 (decision 8: the adapters reach the member through `handlers`);
 *                     ADR 0327 (decision 7 and its amendment of 2026-12-05: the served call's scope, STA-3274); ADR
 *                     0232 (decision 8 and the amendment of 2026-12-09: report once, problem details).
 */
import type { MemberIR } from "#core/types/member-ir.type";

/** The local name the configured actor function is imported as, so it never clashes with the file's own names. */
const ACTOR_OF = "hostActorOf";

/**
 * The imports and the body `emitEncoreHttp` adds to a typed service's `http.ts`.
 *
 * @param ir - a service in typed mode.
 * @example
 * encoreTypedBridge(ir).body[0]; // "/** What a typed endpoint states: ..."
 */
export function encoreTypedBridge(ir: MemberIR): {
  readonly imports: readonly string[];
  readonly body: readonly string[];
} {
  const actor = ir.encoreEndpoints?.actor;
  const mapped =
    typeof actor === "object" &&
    actor !== null &&
    typeof (actor as { from?: unknown }).from === "string" &&
    typeof (actor as { name?: unknown }).name === "string"
      ? (actor as { from: string; name: string; keyFields?: unknown })
      : undefined;
  // The host's own key markers; checkEncoreEndpoints refuses a malformed list before anything is written.
  const keyFields =
    Array.isArray(mapped?.keyFields) &&
    mapped.keyFields.length > 0 &&
    mapped.keyFields.every((field) => typeof field === "string")
      ? (mapped.keyFields as string[])
      : undefined;
  return {
    imports: [
      'import { currentRequest } from "encore.dev";',
      'import { APIError, type ErrCode } from "encore.dev/api";',
      'import { getAuthData } from "~encore/auth";',
      ...(mapped === undefined
        ? []
        : [
            `import { ${mapped.name === ACTOR_OF ? ACTOR_OF : `${mapped.name} as ${ACTOR_OF}`} } from ${JSON.stringify(mapped.from)};`,
          ]),
    ],
    body: [
      "/** What a typed endpoint states: whether anonymous callers may reach it, its action, its input and the call it runs. */",
      "interface TypedCall {",
      "  anonymous: boolean;",
      "  action: AnyClass;",
      "  input: object;",
      "  execute: (",
      "    container: Container,",
      "    input: Record<string, unknown>,",
      "    actor: Actor,",
      "    request: Request,",
      "    call: ServedCallOptions | undefined,",
      "    callId: string,",
      "  ) => Promise<unknown>;",
      "}",
      "",
      "/**",
      " * Runs one typed endpoint's call through `serveTypedCall`: the guards over the request Encore received, the actor",
      " * from the app's verified auth data, then the call; a refusal is thrown as Encore's `APIError` (STA-2934).",
      " */",
      "export async function answerTyped<Output>(call: TypedCall): Promise<Output> {",
      "  const meta = currentRequest();",
      '  if (meta?.type !== "api-call") throw new Error("answerTyped runs only inside an Encore API call");',
      "  const headers = new Headers();",
      "  for (const [name, value] of Object.entries(meta.headers))",
      '    headers.set(name, Array.isArray(value) ? value.join(name.toLowerCase() === "cookie" ? "; " : ", ") : value);',
      '  const request = new Request(new URL(meta.pathAndQuery, "http://encore"), { method: meta.method, headers });',
      "  // The caller the app's auth handler verified; none when it presented no credential (an `auth: false` endpoint).",
      "  const auth = getAuthData();",
      `  const actor = auth === null || auth === undefined ? undefined : ${mapped === undefined ? "auth.actor" : `${ACTOR_OF}(auth)`};`,
      "  // The path wins over the input, so a caller cannot name another record than the one it addressed.",
      "  const input = { ...(call.input as Record<string, unknown>), ...meta.pathParams };",
      "  // The call's one correlation id, the pipeline's callId (ADR 0147 amendment of 2026-12-09).",
      "  const callId = correlationIdOf(request, meta.trace?.traceId);",
      "  const answer = await app.handlers.run((container) =>",
      "    serveTypedCall({",
      "      request,",
      "      actor,",
      "      authData: auth,",
      ...(keyFields === undefined ? [] : [`      keyFields: ${JSON.stringify(keyFields)},`]),
      "      anonymous: call.anonymous,",
      "      action: call.action,",
      "      guard: (guarded) => app.handlers.guard(guarded, container),",
      "      // serveTypedCall resolves a signed-in caller's scope over this container (STA-3274).",
      "      container,",
      "      execute: (verified, served) => call.execute(container, input, verified, request, served, callId),",
      "      // Every problem names the call's id; an unexpected error is reported once and answered `internal`.",
      "      correlationId: callId,",
      "      reporter: app.reporter,",
      "    }),",
      "  );",
      "  // ADR 0325 r22: the answer's Cache-Control, which the answer type declares as an Encore header field.",
      "  if (answer.ok) return { ...(answer.output as object | undefined), cacheControl: answer.cacheControl } as Output;",
      "  // The problem details (RFC 9457 members plus the ADR 0140 envelope) ride in the APIError's details.",
      "  throw new APIError(answer.code as ErrCode, answer.envelope.code, undefined, { ...answer.envelope });",
      "}",
      "",
    ],
  };
}
