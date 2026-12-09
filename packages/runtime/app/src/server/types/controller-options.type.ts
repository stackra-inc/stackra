/**
 * Stackra file contract:
 * Purpose: `ControllerOptions`, what a raw endpoint states in `Controller({ ... })`: its route path, written once, and
 *          its guard, which is exactly one of two (STA-3980 F1):
 *          - `permission` (with optional `actors`): the caller must be signed in as one of `actors` (default: a user)
 *            and hold the permission where it acts; `handle` then runs inside the call's `CallIsolation`, so the
 *            database reads it makes see the caller's tenant and scope only (`runController`);
 *          - `public: { reason }`: the endpoint is reachable without a Stackra session because it checks its own
 *            credential (a one-time token in the query, a provider's signature, a hook password) or serves the sign-in
 *            flow itself. The reason is written down so a reviewer reads why, and gen records it.
 * Boundary: a type only. The union makes a controller with neither guard, or with both, a compile error; gen refuses
 *           the same (`controller_unguarded`) for code it reads, and `runController` refuses an unguarded class at
 *           run time (a 403), so no path serves a controller nobody guarded. Gen reads the options from the syntax
 *           tree and locks the path in `stackra.manifest.json` (ADR 0294 decision 20), so each value is a literal.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 16 Controller row, decision 20, amendment of 2026-12-09: guarded raw
 *                     controllers); ADR 0138 (permission step); ADR 0495 (the call's isolation); http-conventions rule
 *                     (raw endpoints).
 */
import type { ActorKind } from "@stackra/contracts";

/** What every controller states: its path. */
interface ControllerPath {
  /** The route path the raw endpoint serves, kebab-case (`/api/auth/*`, `/orders/stream`). */
  readonly path: string;
}

/** A controller that only a signed-in caller holding `permission` reaches. */
interface PermissionGuard {
  /**
   * The permission the caller must hold where it acts (`orders.order.stream`), checked by the bound `AccessControl`
   * (`@stackra/iam`) before `handle` runs. A grant of it must exist in a role for anyone to reach the endpoint.
   */
  readonly permission: string;

  /**
   * The actor kinds that may call it; default `[ActorKind.User]`. Listing `ActorKind.Anonymous` lets a visitor in
   * without a session (the permission then is not checked for the visitor, as for an anonymous action). An API key's
   * caller (`ActorKind.ApiClient`) is refused unless listed, and then its key must cover the permission.
   */
  readonly actors?: readonly ActorKind[];

  /** Not with `permission`: a controller is either guarded or public. */
  readonly public?: never;
}

/** A controller that is reachable without a Stackra session, and why. */
interface PublicGuard {
  /**
   * Why the endpoint needs no session: the credential it checks itself, or the flow it serves (`"tusd hook password,
   * compared in constant time"`, `"the sign-in flow itself"`). Required and non-empty, so the choice is visible.
   */
  readonly public: { readonly reason: string };

  /** Not with `public`. */
  readonly permission?: never;

  /** Not with `public`: a public controller runs as whoever calls it and reads its own credential. */
  readonly actors?: never;
}

/** The options of `Controller({ ... })`: the path and exactly one guard. */
export type ControllerOptions = ControllerPath & (PermissionGuard | PublicGuard);
