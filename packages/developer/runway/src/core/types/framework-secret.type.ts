/**
 * Stackra file contract:
 * Purpose: `FrameworkSecret`, one row of `FRAMEWORK_SECRETS` (STA-4008): a name a Stackra package reads, which
 *          package reads it, and how its value comes to exist: a default the vault stage makes (`format` with its
 *          options), the closed list of values a configured name may hold (`allowed`), or the command that issues it
 *          (`issuedBy`) when the vault cannot make it.
 * Boundary: type only; names, formats and allowed configuration values, never a secret value.
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendment of 2026-12-09: framework secret formats); ADR 0173; STA-4008.
 */
import type { SecretFormat } from "#core/enums/secret-format.enum";

/** How one framework-read name gets its value. */
export interface FrameworkSecret {
  /** The package and field that reads it (`@stackra/outbox EventsRelayConfig.signingKey`). */
  readonly reader: string;
  /** What the reader expects, for listings and refusals. */
  readonly expects: string;
  /**
   * The format the vault stage makes it with when a Worker member binds it and the vault section does not declare
   * it, and the only format a declaration may name. Absent when `issuedBy` makes it.
   */
  readonly format?: SecretFormat;
  /** The default template of a `literal` (`store`). */
  readonly value?: string;
  /** The prefix of a `public-id` (`scp`). */
  readonly prefix?: string;
  /** The values a `literal` may hold (a driver name list); any value when absent. */
  readonly allowed?: readonly string[];
  /** The command that issues the value into the vault when no generator can (`runway identity apply`). */
  readonly issuedBy?: string;
}
