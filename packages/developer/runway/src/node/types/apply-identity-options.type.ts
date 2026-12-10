/**
 * Stackra file contract:
 * Purpose: `ApplyIdentityOptions`, how `applyIdentity` runs (STA-3856): the ports it acts through (by default the
 *          ZITADEL driver for the plan's issuer and the self-hosted vault's `infisical` driver), whether it applies or
 *          only prints, whether it issues every secret again, the admin token's life, where its lines go, the CI
 *          proof's answer, the clock and the job's environment.
 * Boundary: a type only. Every field is optional, so `applyIdentity(plan)` is a dry run with the default ports, and
 *           `stackra runway up` (G7) passes `{ apply: true }`.
 * Runtime: node
 * Governing contract: ADR 0173; ADR 0544 (decision 7); STA-2100; STA-3856.
 */
import type { IdentityProviderAdmin } from "#core/ports/identity-provider-admin.port";
import type { VaultWriter } from "#core/ports/vault-writer.port";
import type { RootRunway } from "#core/types/root-runway.type";

/** The options of one identity run. */
export type ApplyIdentityOptions = {
  /** The identity provider; default `ZitadelIdentityProviderAdminDriver` on the plan's issuer. */
  readonly idp?: IdentityProviderAdmin | undefined;
  /** Where issued values go; default `InfisicalVaultWriterDriver` (the generated-secrets stage can pass its own). */
  readonly vault?: VaultWriter | undefined;
  /** False (the default) prints the plan and calls nothing. */
  readonly apply?: boolean | undefined;
  /** Issue every secret again: each BFF's client secret, the admin token, and the events and claims signing keys. */
  readonly rotate?: boolean | undefined;
  /** The admin token's life in days, over the plan's. */
  readonly tokenDays?: number | undefined;
  /** Receives each line, names and ids only; default nowhere. */
  readonly log?: ((line: string) => void) | undefined;
  /** The root runway's `providers.github`, which the CI proof checks the job against. */
  readonly github?: NonNullable<RootRunway["providers"]>["github"] | undefined;
  /** A test's answer to "is this a proved CI job"; by default the GitHub OIDC token answers it. */
  readonly ci?: boolean | undefined;
  /** The clock a token's expiry is counted from; a test replaces it. */
  readonly now?: (() => Date) | undefined;
  /** The job's environment the default drivers read; default `process.env`. */
  readonly env?: Readonly<Record<string, string | undefined>> | undefined;
};
