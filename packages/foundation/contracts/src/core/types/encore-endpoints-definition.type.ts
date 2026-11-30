/**
 * Stackra file contract:
 * Purpose: `EncoreEndpointsDefinition`, the `encore.endpoints` section of `defineService`: whether gen writes the
 *          service's action and query endpoints as raw adapters (the default) or as typed Encore endpoints behind the
 *          host app's own auth handler, and, for typed, the host function that turns its auth data into the call's
 *          actor.
 * Boundary: a type only; static data gen reads from `stackra.config.ts`. `actor` names a function, it never holds one:
 *           gen imports it into the generated adapter, so the actor (and its tenant) comes only from the auth data the
 *           app's auth handler verified, never from the request body, a path parameter or a header.
 * Runtime: isomorphic
 * Governing contract: ADR 0237 (STA-2934 note); ADR 0098 (the actor from the credential); ADR 0295 (decision 4).
 */
import type { EncoreEndpointMode } from "#core/enums/encore-endpoint-mode.enum";

/** How gen writes a service's Encore endpoints. */
export type EncoreEndpointsDefinition = {
  /** `Raw` (the default when the section is absent) or `Typed`. */
  readonly mode: EncoreEndpointMode;
  /**
   * `Typed` only: the exported function `(authData) => Actor` that maps the host's auth data (`getAuthData()` of
   * `~encore/auth`) to the actor the action pipeline runs as, its tenant included (`scopeId`). `from` is an import
   * specifier the generated `stackra-encore/<member>/http.ts` resolves (`#node/auth/actor-of-auth-data.function`).
   * Absent, the auth data must carry the actor itself as `actor` (Stackra's `CallAuthData`).
   */
  readonly actor?: { readonly from: string; readonly name: string };
};
