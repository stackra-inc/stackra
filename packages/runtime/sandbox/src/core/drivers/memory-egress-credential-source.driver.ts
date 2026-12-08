/**
 * Stackra file contract:
 * Purpose: `MemoryEgressCredentialSourceDriver`, the `memory` driver of `EgressCredentialSource`: credential headers a test
 *          sets per tenant, connection and host (`set`).
 * Boundary: nothing survives the instance; a tenant reads only its own connections (another tenant's connection with
 *           the same id gives nothing). Never bound in production: real credentials live in the integrations vault.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decision 4); ADR 0266 (memory drivers first).
 */
import { Driver } from "@stackra/container";

import { EgressCredentialSource } from "#contracts/index";

/** The key of one tenant's connection for one host. */
const keyOf = (scopeId: string, connection: string, host: string): string =>
  JSON.stringify([scopeId, connection, host.toLowerCase()]);

/**
 * Credentials in memory.
 *
 * @example
 * credentials.set("ten_42", "conn_github", "api.github.com", { authorization: "Bearer test" });
 */
export class MemoryEgressCredentialSourceDriver extends Driver(EgressCredentialSource) {
  /** The headers by tenant, connection and host. */
  private readonly headers = new Map<string, Readonly<Record<string, string>>>();

  /** Sets the headers of `scopeId`'s `connection` for `host`. */
  set(
    scopeId: string,
    connection: string,
    host: string,
    headers: Readonly<Record<string, string>>,
  ): this {
    this.headers.set(keyOf(scopeId, connection, host), { ...headers });
    return this;
  }

  /** Implements `EgressCredentialSource.headersFor`, documented there. */
  async headersFor(
    scopeId: string,
    connection: string,
    host: string,
  ): Promise<Readonly<Record<string, string>>> {
    return { ...this.headers.get(keyOf(scopeId, connection, host)) };
  }
}
