/**
 * Stackra file contract:
 * Purpose: the `EgressCredentialSource` port: the request headers that carry an integrations connection's credential
 *          (`authorization: Bearer …`, an API key header) for one host, which the egress gateway sets on the way out.
 * Boundary: an abstract class that is its own token, keyed `sandbox.EgressCredentialSource`. Drivers: `none` (the
 *           default: adds nothing), `memory` (tests). A deployment binds a driver that reads the connection from the
 *           integrations vault (ADR 0308 rule 12) for the policy's tenant, never a connection of another tenant. The
 *           headers never reach the sandbox, a log or an error. A leaf file.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decision 4: credentials added outside the sandbox); ADR 0308 (rule 12); ADR 0142.
 */
import { Port } from "@stackra/contracts";

/**
 * Resolves credentials for the egress gateway.
 *
 * @example
 * const headers = await credentials.headersFor("ten_42", "conn_github_42", "api.github.com");
 */
export abstract class EgressCredentialSource extends Port {
  /** Type-only port key, so `DriverName<EgressCredentialSource>` narrows to this port's drivers. */
  declare readonly "~key": "sandbox.EgressCredentialSource";

  /**
   * The headers that carry connection `connection`'s credential to `host`, for tenant `scopeId`.
   *
   * @returns the headers by lower-case name; empty when the connection has none for the host.
   */
  abstract headersFor(
    scopeId: string,
    connection: string,
    host: string,
  ): Promise<Readonly<Record<string, string>>>;
}
