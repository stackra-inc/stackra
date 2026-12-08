/**
 * Stackra file contract:
 * Purpose: `DataSecretNames`, the vault names one role's credentials are written under, and the variable aliases the
 *          service reads.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616); ADR 0544 decision 7.
 */
/** The secret names of one role. */
export interface DataSecretNames {
  /** The secret name that holds the login user, `<RESOURCE>_<ROLE>_USER`. */
  readonly user: string;
  /** The secret name that holds the login password, `<RESOURCE>_<ROLE>_PASSWORD`. */
  readonly password: string;
  /** The secret name that holds the connection URL, `<RESOURCE>_<ROLE>_URL`. */
  readonly url: string;
  /** Extra names the URL is also written under: `DATABASE_URL` for app, `DATABASE_DIRECT_URL` for migrator. */
  readonly aliases: readonly string[];
}
