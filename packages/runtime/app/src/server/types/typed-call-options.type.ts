/**
 * Stackra file contract:
 * Purpose: `TypedCallOptions`, what `serveTypedCall` needs to run one call of a typed Encore endpoint: the request as
 *          Encore saw it (method, URL and headers; Encore already parsed and validated the body), the actor the host
 *          app's auth handler verified, whether the call lists the anonymous actor, the action it runs, the call's
 *          container (the scope step reads its resolver chain, STA-3274), and the two seams the generated adapter fills
 *          (`guard`, `execute`), plus the call's correlation id (carried in every problem it answers) and the reporter
 *          a non-refusal error goes to (ADR 0232 amendment of 2026-12-09).
 * Boundary: a type only. The seams are functions, so the library depends on neither `@stackra/actions` nor Encore. The
 *           actor is already mapped from the host's auth data by the generated adapter; nothing here reads a credential,
 *           and the auth data is read only for the fields that mark an API key and for whether one was presented.
 * Runtime: node
 * Governing contract: ADR 0237 (STA-2934 note: typed endpoints behind the app's auth handler); ADR 0098 (the actor from
 *                     the credential); ADR 0457 (request guards); ADR 0327 (amendment of 2026-12-05: the served call's
 *                     scope); ADR 0232 (decision 8 and the amendment of 2026-12-09: report once, answer problem
 *                     details).
 */
import type { AnyClass, Container } from "@stackra/container";
import type { Actor } from "@stackra/contracts";
import type { ErrorReporter } from "@stackra/errors/contracts";

import type { ServedCallOptions } from "#server/types/served-call-options.type";

/** The inputs of one typed call. */
export interface TypedCallOptions {
  /** The request as Encore received it: method, URL and headers. It has no body: Encore parsed it into the input. */
  readonly request: Request;

  /**
   * The actor the host app's Encore auth handler verified, mapped from its auth data (`getAuthData()`); undefined
   * when the call presented no credential, which Encore allows only on an `auth: false` endpoint.
   */
  readonly actor: Actor | undefined;

  /**
   * The host's auth data as Encore returned it (`getAuthData()`), read only for the key markers: a call whose auth data
   * holds a field of `TYPED_KEY_FIELDS` or `keyFields`, or whose actor is an API client, is refused (STA-2934); any
   * auth data with no signed-in actor is a presented credential that verified nobody, refused 401 (STA-2947).
   */
  readonly authData: unknown;

  /** The host's own key-marker fields (`encore.endpoints.actor.keyFields`), beside `TYPED_KEY_FIELDS`. */
  readonly keyFields?: readonly string[];

  /** True when the call lists the anonymous actor: with no auth data it runs as a new anonymous visitor. */
  readonly anonymous: boolean;

  /** The action or query class the call runs; its `credentials: "ignore"` makes the call anonymous. */
  readonly action: AnyClass;

  /**
   * The call's request container. Required: the scope step resolves a signed-in caller's scope through its bound
   * resolver chain (`servedCallOptions`), so no caller of `serveTypedCall` can skip it (STA-3274).
   */
  readonly container: Pick<Container, "get" | "has">;

  /** Runs every request guard on the body-less request (`app.handlers.guard`). */
  readonly guard: (request: Request) => Promise<void>;

  /** Runs the call as `actor` (the action pipeline) with its served call options (a signed-in caller's scope). */
  readonly execute: (actor: Actor, call: ServedCallOptions | undefined) => Promise<unknown>;

  /** The call's one correlation id (the pipeline's `callId`): every problem the call answers carries it. */
  readonly correlationId?: string;

  /**
   * Where an error that is not a refusal goes, once, before the call answers the `internal` problem. Without it such
   * an error propagates for Encore's own 500, as before 0.37.
   */
  readonly reporter?: ErrorReporter;
}
