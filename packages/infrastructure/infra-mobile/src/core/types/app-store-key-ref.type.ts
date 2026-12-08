/**
 * Stackra file contract:
 * Purpose: `AppStoreKeyRef`, how a scope's individual App Store Connect API key is known after the platform created it
 *          in the member's team: its key id (Users and Access, Integrations, Individual Keys) and the vault name the
 *          sealed `.p8` text is stored under for that scope.
 * Boundary: type only; names, never the key. The `.p8` text is sealed by the scope-bound secret store the caller
 *           holds and is never read, returned or logged by this package.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 8); ADR 0173 (no secret value outside the vault); STA-3666.
 */

/** The reference to a scope's sealed App Store Connect individual key. */
export type AppStoreKeyRef = {
  /** The key id, ten upper-case letters and digits; the JWT's `kid`. Not secret. */
  readonly keyId: string;
  /** The vault name the `.p8` text is sealed under in the scope's secret store, SCREAMING_SNAKE. */
  readonly vaultName: string;
};
