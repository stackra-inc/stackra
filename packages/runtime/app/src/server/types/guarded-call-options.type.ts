/**
 * Stackra file contract:
 * Purpose: `GuardedCallOptions`, what `serveGuardedCall` needs to answer one inbound HTTP call: the request (body
 *          unread), the body cap, the route template, whether the call lists the anonymous actor, the action it runs,
 *          whether it is raw, the call's container (the scope step reads its resolver chain, STA-3274), the call's
 *          correlation id, whether it reads no credential (`credentials: "ignore"`, an inbound webhook),
 *          the three seams the generated adapter fills (`guard`, `authenticate`, `execute`), and the `Metrics` every
 *          answer is recorded in (`http.server.request.duration`).
 * Boundary: a type only. The seams are functions, so the library depends on neither `@stackra/actions` nor Encore.
 * Runtime: node
 * Governing contract: ADR 0237 (STA-2577 note: every generated adapter is raw); STA-1467 (body read deadline); ADR 0437
 *                     (server-check order); ADR 0457 (request guards); ADR 0098 (the actor from the credential); ADR 0327
 *                     (amendment of 2026-12-05: the served call's scope); ADR 0140 (`correlationId`); ADR 0184
 *                     (decisions 1 and 3: the HTTP server histogram).
 */
import type { AnyClass, Container } from "@stackra/container";
import type { Actor, Metrics } from "@stackra/contracts";

import type { CallAuthData } from "#server/types/call-auth-data.type";
import type { CallCredentials } from "#server/types/call-credentials.type";
import type { ServedCallOptions } from "#server/types/served-call-options.type";
import type { VisitorIdentity } from "#server/types/visitor-identity.type";

/** The inputs of one guarded call. */
export interface GuardedCallOptions {
  /** The inbound request as Encore received it; its body is read here, once, under `maxBodyBytes`. */
  readonly request: Request;

  /** The route template (`/orders/:orderId`); its `:name` segments are read from the request path. */
  readonly path: string;

  /** The body cap in bytes (`HttpConfig.maxBodyBytes`); a larger body is answered 413 before any guard. */
  readonly maxBodyBytes: number;

  /**
   * How long the body may take to arrive in full, in milliseconds (`HttpConfig.bodyReadTimeoutMs`); a slower one is
   * answered 408 before any guard, so a slow upload never holds its load-shedding place past it (STA-1467). No
   * deadline when absent or 0.
   */
  readonly bodyReadTimeoutMs?: number;

  /** True when the call lists the anonymous actor: with no `Authorization` header it runs as an anonymous visitor. */
  readonly anonymous: boolean;

  /**
   * The action or query class the call runs, which `holdCallerToken` reads for `onBehalfOf: { secondHop: true }`.
   * Absent for a hand-written controller: it may forward a user's own bearer (a first hop), never a forwarded token.
   */
  readonly action?: AnyClass | undefined;

  /** The call's input schema class: its registered schema types the query string of a GET or DELETE (numbers, booleans, arrays). */
  readonly input?: AnyClass | undefined;

  /** True for a hand-written controller: the body is not parsed and `execute` answers a `Response` itself. */
  readonly raw?: boolean;

  /**
   * The call's request container. Required: the scope step resolves a signed-in caller's scope through its bound
   * resolver chain (`servedCallOptions`), so no caller of `serveGuardedCall` can skip it (STA-3274).
   */
  readonly container: Pick<Container, "get" | "has">;

  /**
   * The call's correlation id (`correlationIdOf`, computed once by the adapter), put on a refusal's envelope. Absent,
   * it is read from the request.
   */
  readonly correlationId?: string | undefined;

  /**
   * `"ignore"` for a call that reads no credential, stated by the adapter: an inbound provider webhook, whose
   * `Authorization` header is the provider's own signature (Tamara's JWT), never a Stackra token. Nothing is verified
   * or held, the call runs as the anonymous actor (with `anonymous`), and the header still reaches `execute`. An action
   * states the same with its own `credentials: "ignore"` option.
   */
  readonly credentials?: "ignore" | undefined;

  /** Runs every request guard on the request carrying the exact body bytes (`app.handlers.guard`). */
  readonly guard: (request: Request) => Promise<void>;

  /** Verifies the credential headers (`CallAuthenticator#authenticate`); throws a refusal when they are bad. */
  readonly authenticate: (
    credentials: CallCredentials,
  ) => Promise<Pick<CallAuthData, "actor" | "call">>;
  /**
   * Who an anonymous call's visitor is (`VisitorIdentityService#resolve`): the id its signed token names, or a new
   * visitor. Absent, every anonymous call is a new visitor.
   */
  readonly visitor?: (request: Request) => Promise<VisitorIdentity>;

  /**
   * The transport's own peer address: the socket's on Node (`req.socket.remoteAddress`), Cloudflare's
   * `CF-Connecting-IP` on Workers. `serveGuardedCall` resolves the call's client from it, a verified edge-signed address
   * or the host's trusted proxy header first (`resolveCallClient`, STA-3968). Absent, only those two can name one.
   */
  readonly remoteAddress?: string | undefined;

  /**
   * Runs the call with its parsed input (`{}` when raw), the verified actor and its served call options (an API key's
   * options, a signed-in caller's resolved scope); a raw call gets the guarded request and an API key's options only.
   */
  readonly execute: (
    input: unknown,
    actor: Actor,
    request: Request,
    call: ServedCallOptions | undefined,
  ) => Promise<unknown>;

  /**
   * Where every answer is recorded: the `http.server.request.duration` histogram in seconds, by method, route template
   * and status code (the generated adapter passes the bound `Metrics`). Absent, nothing is recorded.
   */
  readonly metrics?: Metrics | undefined;
}
