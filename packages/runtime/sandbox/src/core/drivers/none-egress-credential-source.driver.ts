/**
 * Stackra file contract:
 * Purpose: `NoneEgressCredentialSourceDriver`, the `none` driver of `EgressCredentialSource` and the default: no credential
 *          store is bound, so the gateway adds no header and a credentialed host gets the sandbox's request as it is.
 * Boundary: holds and reaches nothing; web-standard, so it runs on every target. A deployment binds a driver that
 *           reads the integrations vault (ADR 0308 rule 12) to add credentials.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decision 4); ADR 0266.
 */
import { Driver } from "@stackra/container";

import { EgressCredentialSource } from "#contracts/index";

/**
 * Adds no credential.
 *
 * @example
 * await new NoneEgressCredentialSourceDriver().headersFor("ten_42", "conn_1", "api.github.com"); // {}
 */
export class NoneEgressCredentialSourceDriver extends Driver(EgressCredentialSource) {
  /** Implements `EgressCredentialSource.headersFor`; always empty. */
  async headersFor(): Promise<Readonly<Record<string, string>>> {
    return {};
  }
}
