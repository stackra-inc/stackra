/**
 * Stackra file contract:
 * Purpose: `ComposeEnvironmentBlock`, the parts of a root runway environment the Compose target reads (STA-3273): its
 *          `destinations` (services must go to `compose`) and the `infra` overrides (`gateway.port`,
 *          `postgres.image`, `nsq.image`, `app.replicas`).
 * Boundary: type only; `composeEnvironmentOf` answers it, and `readComposeContext` checks each value's type before
 *           it uses it, so every leaf is `unknown`.
 * Runtime: node
 * Governing contract: the 2026-12-04 loop 1 plan, step 10 and item A42; ADR 0296; STA-3273.
 */

/** The parts of an environment's block the Compose target reads. */
export type ComposeEnvironmentBlock = {
  /** Where each kind of the environment deploys (`services: compose` for this target), by kind. */
  readonly destinations?: Readonly<Record<string, string>>;
  /** The Compose overrides: the gateway's published port, the Postgres and NSQ images, the app's replicas. */
  readonly infra?: {
    readonly gateway?: { readonly port?: unknown };
    readonly postgres?: { readonly image?: unknown };
    readonly nsq?: { readonly image?: unknown };
    readonly app?: { readonly replicas?: unknown };
  };
};
