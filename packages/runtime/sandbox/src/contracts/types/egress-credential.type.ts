/**
 * Stackra file contract:
 * Purpose: `EgressCredential`, one credential an egress policy attaches to an allowed host: which host it is for and
 *          which integrations connection holds it. The gateway asks `EgressCredentialSource` for the headers of that
 *          connection and sets them on the way out, so the secret never enters the sandbox.
 * Boundary: a type only. It names a connection, never a secret value (ADR 0308 rule 12).
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decision 4: credentials added outside the sandbox); ADR 0308 (rule 12).
 */

/**
 * A credential for an allowed host.
 *
 * @example
 * const credential: EgressCredential = { host: "api.github.com", connection: "conn_github_42" };
 */
export interface EgressCredential {
  /** The exact host the credential is sent to; never a wildcard. */
  readonly host: string;

  /** The id of the integrations connection that holds the credential. */
  readonly connection: string;
}
