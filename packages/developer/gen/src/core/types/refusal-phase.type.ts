/**
 * Stackra file contract:
 * Purpose: `RefusalPhase`, the part of a gen run a catalogued finding comes from, so a reader of the catalogue knows
 *          where to look: `discover` (reading the member's source), `manifest` (identities and the committed
 *          manifest), `check` (the programming-model rules on models, actions, endpoints and data), `migrations` (the
 *          migration lock, order and SQL), `emit` (the generated files: clients, wiring, settings, i18n, the Expo
 *          config), `docs` (the docs site) and `host` (the host app, the root runway, routes and runtime resources).
 * Boundary: a type only; `REFUSAL_CATALOGUE` gives every code one phase, and the docs page groups codes by it.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 22); STA-3294 question 8 (the published refusal catalogue).
 */

/** The part of a gen run a catalogued finding comes from. */
export type RefusalPhase =
  | "check"
  | "discover"
  | "docs"
  | "emit"
  | "host"
  | "manifest"
  | "migrations";
