/**
 * Stackra file contract:
 * Purpose: `Controller`, the kind base of a raw endpoint that is not an action (`/api/auth/*`, a stream): `extends
 *          Controller({ path, permission })` or `extends Controller({ path, public: { reason } })` in a module's `raw/`
 *          group, with one `handle(request)` that answers a Fetch `Response`. The interface of the same name is its
 *          instance side. Every controller declares exactly one guard (STA-3980 F1): a permission (the adapter checks
 *          it and runs `handle` in the caller's isolation, `runController`) or a public marker with its reason.
 * Boundary: a service member only (0130 decision 3). The kind and the path are recorded in the kind registry; gen
 *           writes the raw Encore adapter that calls `handle` through `ServerApp.handlers.run`. An inbound webhook is
 *           a `WebhookEvent`, never a controller. The `~kind` brand is type-only; the base keeps no state.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 16 and 25; the `@Controller` decorator is retired; amendment of 2026-12-09:
 *                     guarded raw controllers); registry v3.1 A13
 *                     (Controller lives in `@stackra/app/server`); http-conventions rule (raw endpoints).
 */
import { createKind } from "@stackra/container";

import type { ControllerClass } from "#server/types/controller-class.type";
import type { ControllerOptions } from "#server/types/controller-options.type";

/** The instance side of every controller; `handle` is abstract, so a controller needs no `override`. */
abstract class ControllerBase {
  /** Type-only kind brand, so a class of another kind cannot stand in for a controller. */
  declare readonly "~kind": "controller";

  /**
   * Answers one raw request. For a permission-guarded controller the adapter has already authenticated the caller,
   * checked the permission and opened its isolation; a public controller checks its own credential here.
   */
  abstract handle(request: Request): Promise<Response>;
}

/** A controller instance. */
export type Controller = ControllerBase;

/**
 * The controller kind base.
 *
 * @example
 * // public: the sign-in flow is reached before there is a session
 * export class AuthCallbackController extends Controller({
 *   path: "/api/auth/callback",
 *   public: { reason: "the sign-in callback; the state and PKCE verifier are its credential" },
 * }) {
 *   constructor(private readonly sessions: SessionService) {
 *     super();
 *   }
 *
 *   async handle(request: Request): Promise<Response> {
 *     return this.sessions.complete(new URL(request.url));
 *   }
 * }
 *
 * // guarded: a signed-in user holding the permission, in their own tenant's isolation
 * export class OrderStreamController extends Controller({ path: "/orders/stream", permission: "orders.order.stream" }) {
 *   async handle(request: Request): Promise<Response> {
 *     return this.orders.stream(request);
 *   }
 * }
 */
export const Controller = createKind(
  "controller",
  // The runtime base keeps no state of the kind's own (0294 d25).
  ControllerBase,
) as (options: ControllerOptions) => ControllerClass;
