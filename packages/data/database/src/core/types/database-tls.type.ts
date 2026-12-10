/**
 * Stackra file contract:
 * Purpose: `DatabaseTls`, the `tls` field of `DatabaseConfig`: the cluster CA file a deployed connection verifies the
 *          server's certificate against (STA-3977, F8 of the 9 December security audit).
 * Boundary: a type only; `DATABASE_CONFIG_SCHEMA` holds its rules and `databaseTlsUrl` applies it.
 * Runtime: isomorphic
 * Governing contract: ADR 0473 (the connection string as the runtime hands it); ADR 0544 (decision 7: TLS to the
 *                     cluster); STA-3977 (F8).
 */

/** How a deployed connection verifies the database server. */
export interface DatabaseTls {
  /**
   * The absolute path of the PEM file of the CA that signed the cluster's server certificates (Pigsty writes it as
   * `/etc/pki/ca.crt` on its nodes); added to the connection string as `sslrootcert` when it names none. Empty keeps
   * the trust store of the process (Node's own, plus `NODE_EXTRA_CA_CERTS`).
   */
  readonly rootCert: string;
}
