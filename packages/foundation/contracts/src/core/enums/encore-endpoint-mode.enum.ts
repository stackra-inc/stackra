/**
 * Stackra file contract:
 * Purpose: how gen writes a service's Encore endpoints, the `encore.endpoints.mode` of `defineService`.
 * Boundary: an `Enum.of` value plus the type of the same name; a build fact read by gen from `stackra.config.ts`, never
 *           by running code. It lives here, beside `MigrationRunner`, so every service can write a typed
 *           `stackra.config.ts` without a dependency cycle.
 * Runtime: isomorphic
 * Governing contract: ADR 0237 (STA-2577 note: raw adapters; STA-2934 note: the typed opt-in); ADR 0295 (decision 4).
 */
import { Enum } from "#core/bases/enum.base";

/**
 * `Raw` is the default: every endpoint is an `api.raw` adapter that Stackra guards and authenticates itself.
 * `Typed` is the opt-in for a service hosted in an Encore app that brings its own auth handler.
 */
export const EncoreEndpointMode = Enum.of({
  /** `api.raw()` adapters, `auth: false` to Encore, guarded and authenticated by `serveGuardedCall` (STA-2577). */
  Raw: "raw",
  /** `api<Input, Output>()` endpoints behind the app's own Encore auth handler, the actor from its auth data. */
  Typed: "typed",
});

/** One of the codes above. */
export type EncoreEndpointMode = Enum.Value<typeof EncoreEndpointMode>;
