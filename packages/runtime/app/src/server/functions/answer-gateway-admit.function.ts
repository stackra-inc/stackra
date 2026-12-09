/**
 * Stackra file contract:
 * Purpose: `answerGatewayAdmit(request, container)`, a service's answer to its product API gateway's admission request
 *          (`POST GATEWAY_CALL.admitRoute`, STA-3827): the gateway asks one service to verify a caller once and to take
 *          the call's rate-limit tokens before it forwards the call, as Encore's gateway runs the app's auth handler
 *          once. In order:
 *          1. the body, read once under `GATEWAY_CALL.maxAdmitBytes` (a larger one is 413);
 *          2. the gateway's signature over the body (`verifyGatewayMessage` with the bound `EdgeSigningKeys` and
 *             `EdgeNonceStore`: the same keys, window and replay store as the edge guard); a missing, wrong, stale or
 *             replayed one, or no bound key source, is one 401 `request_refused`;
 *          3. the credentials, when sent: verified by the service's own `CallAuthenticator` (the identity config, the
 *             JWKS, the service principals and the API key verifier it is wired with); a refused one is the same 401;
 *          4. each rate limit, in order, from the bound `RateLimitStore` (the port the action pipeline's limits use), the
 *             key `gateway:<key>:<caller or client>`; the first that refuses is answered as `limited` with its wait.
 *          The 200 answer is a `GatewayAdmitAnswer`; the gateway signs the caller onto the call it forwards.
 * Boundary: never logs or echoes the body or a credential. An authenticator outage propagates, for the caller's
 *           `answerFailure` (500), which the gateway answers 503. A rate limit that cannot be counted (no store bound,
 *           or one that throws) lets the call through and says `degraded`, so a store outage never takes the API down;
 *           the gateway logs it. Public ids only travel back, never a token.
 * Runtime: node
 * Governing contract: ADR 0209 (amendment of 2026-12-09: the gateway verifies once, through one service's
 *                     authenticator); ADR 0437 (decision 4); ADR 0542 (amendment of 2026-12-09); STA-3827.
 */
import { RateLimitStore } from "@stackra/actions/contracts";
import type { Container } from "@stackra/container";
import { ErrorKind, isRefusal } from "@stackra/errors";

import { EdgeNonceStore } from "#contracts/ports/edge-nonce-store.port";
import { EdgeSigningKeys } from "#contracts/ports/edge-signing-keys.port";
import { GATEWAY_CALL } from "#core/constants/gateway-call.constant";
import { readCappedBody } from "#server/functions/read-capped-body.function";
import { verifyGatewayMessage } from "#server/functions/verify-gateway-message.function";
import { CallAuthenticator } from "#server/services/call-authenticator.service";
import type { CallCredentials } from "#server/types/call-credentials.type";
import type { GatewayAdmitAnswer } from "#server/types/gateway-admit-answer.type";
import type { GatewayAdmitLimit } from "#server/types/gateway-admit-limit.type";
import type { GatewayAdmitRequest } from "#server/types/gateway-admit-request.type";
import type { GatewayVouchedCall } from "#server/types/gateway-vouched-call.type";

/** Answers no store and no proxy may keep. */
const NO_STORE = { "cache-control": "no-store" } as const;

/** The one answer of a refused admission: no detail on which check failed. */
function refused(): Response {
  return Response.json(
    { code: "request_refused", category: "unauthenticated", retryable: false },
    { status: 401, headers: NO_STORE },
  );
}

/** Whether `value` is a plain object. */
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** The credential headers in `value`, keeping only the three string fields `CallAuthenticator` reads. */
function credentialsOf(value: unknown): CallCredentials | undefined {
  if (!isObject(value)) return undefined;
  const pick = (name: string) => (typeof value[name] === "string" ? value[name] : undefined);
  const authorization = pick("authorization");
  const onBehalfOf = pick("onBehalfOf");
  const origin = pick("origin");
  return {
    ...(authorization === undefined ? {} : { authorization }),
    ...(onBehalfOf === undefined ? {} : { onBehalfOf }),
    ...(origin === undefined ? {} : { origin }),
  };
}

/** The well-formed limits in `value`; one that is not well formed refuses the whole admission. */
function limitsOf(value: unknown): GatewayAdmitLimit[] | undefined {
  if (value === undefined) return [];
  if (!Array.isArray(value)) return undefined;
  const limits: GatewayAdmitLimit[] = [];
  for (const entry of value as unknown[]) {
    if (!isObject(entry)) return undefined;
    const { key, capacity, tokensPerSecond, perCaller, client } = entry;
    if (
      typeof key !== "string" ||
      typeof client !== "string" ||
      typeof perCaller !== "boolean" ||
      typeof capacity !== "number" ||
      !Number.isInteger(capacity) ||
      capacity < 1 ||
      typeof tokensPerSecond !== "number" ||
      !(tokensPerSecond > 0)
    )
      return undefined;
    limits.push({ key, capacity, tokensPerSecond, perCaller, client });
  }
  return limits;
}

/** Who a limit counts: the caller acting (the user a service acts for first), else the client address. */
function subjectOf(limit: GatewayAdmitLimit, caller: GatewayVouchedCall | undefined): string {
  if (limit.perCaller && caller !== undefined)
    return `caller:${caller.actor.onBehalfOf?.id ?? caller.actor.id}`;
  return `client:${limit.client}`;
}

/**
 * The admission of one gateway call.
 *
 * @param request - the admission request as the gateway sent it, body unread.
 * @param container - the call's request container: its key source, nonce store, authenticator and rate-limit store.
 * @throws an authenticator outage (as a rejection), for the caller's `answerFailure`.
 * @example
 * if (method === "POST" && url.pathname === GATEWAY_CALL.admitRoute) return answerGatewayAdmit(request, container);
 */
export async function answerGatewayAdmit(
  request: Request,
  container: Pick<Container, "get" | "has">,
): Promise<Response> {
  const bytes = await readCappedBody(request.body, GATEWAY_CALL.maxAdmitBytes);
  if (bytes === undefined)
    return Response.json(
      { code: "payload_too_large", category: "validation", retryable: false },
      { status: 413, headers: NO_STORE },
    );
  // No key source bound: no gateway signature can verify, so every admission is refused (fail closed).
  if (!container.has(EdgeSigningKeys) || !container.has(EdgeNonceStore)) return refused();
  const body = new TextDecoder().decode(bytes);
  const signed = await verifyGatewayMessage(
    request.headers,
    {
      label: GATEWAY_CALL.labels.admit,
      method: "POST",
      path: GATEWAY_CALL.admitRoute,
      payload: body,
    },
    {
      keys: container.get(EdgeSigningKeys),
      nonces: container.get(EdgeNonceStore),
      maxAge: GATEWAY_CALL.maxAgeSeconds,
    },
  );
  if (!signed) return refused();

  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return refused();
  }
  if (!isObject(parsed)) return refused();
  // the body as `GatewayAdmitRequest` describes it, each field checked before it is used
  const limits = limitsOf(parsed["limits" satisfies keyof GatewayAdmitRequest]);
  if (limits === undefined) return refused();

  let caller: GatewayVouchedCall | undefined;
  const sent = parsed["credentials" satisfies keyof GatewayAdmitRequest];
  if (sent !== undefined) {
    const credentials = credentialsOf(sent);
    if (credentials === undefined) return refused();
    try {
      const { actor, call } = await new CallAuthenticator(container).authenticate(credentials);
      caller = call === undefined ? { actor } : { actor, call };
    } catch (error) {
      // the authenticator's one refusal is a bad credential; an issuer or key store outage stays an outage
      if (isRefusal(error) && error.kind === ErrorKind.Unauthenticated) return refused();
      throw error;
    }
  }

  let limited: GatewayAdmitAnswer["limited"];
  let degraded = false;
  if (limits.length > 0) {
    if (container.has(RateLimitStore)) {
      const store = container.get(RateLimitStore);
      const now = new Date();
      for (const limit of limits) {
        try {
          const decision = await store.take(
            `gateway:${limit.key}:${subjectOf(limit, caller)}`,
            { capacity: limit.capacity, tokensPerSecond: limit.tokensPerSecond },
            now,
          );
          if (!decision.allowed) {
            limited = {
              key: limit.key,
              capacity: limit.capacity,
              retryAfterMs: decision.retryAfterMs,
            };
            break;
          }
        } catch {
          // a store outage lets the call through (the gateway logs `degraded`), never takes the API down
          degraded = true;
        }
      }
    } else degraded = true;
  }
  const answer: GatewayAdmitAnswer = {
    ...(caller === undefined ? {} : { caller }),
    ...(limited === undefined ? {} : { limited }),
    ...(degraded ? { degraded } : {}),
  };
  return Response.json(answer, { headers: NO_STORE });
}
