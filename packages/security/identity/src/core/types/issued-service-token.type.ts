/**
 * Stackra file contract:
 * Purpose: `IssuedServiceToken`, what one token request answered: the access token and how many seconds it lives.
 * Boundary: a type only, internal to this package's `ServiceTokens` drivers; the token is never logged.
 * Runtime: isomorphic
 * Governing contract: RFC 6749 (section 5.1); ADR 0209 (decision 3); STA-3567.
 */

/** One issued token. */
export interface IssuedServiceToken {
  /** The access token, sent as `Authorization: Bearer`. */
  readonly token: string;

  /** Its lifetime in seconds, from the answer's `expires_in`. */
  readonly seconds: number;
}
