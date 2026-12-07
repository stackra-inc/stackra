/**
 * Stackra file contract:
 * Purpose: the `CustomHostnames` port: the lifecycle of a scope's own domain at the custom-hostname provider (Cloudflare
 *          for SaaS): create it with a TXT-validated certificate, read it to poll its state and the records still to
 *          add, and delete it (STA-3549).
 * Boundary: an abstract class that is its own token, kept in `.` beside the `CustomHostname` type it names.
 *           Driver-agnostic: `CloudflareCustomHostnamesDriver` calls Cloudflare's API with `fetch`;
 *           `MemoryCustomHostnamesDriver` serves tests and local runs. It answers the provider's view only: the
 *           registry of a scope's hostnames, the CNAME check (`pending_dns`) and removal (`removed`) are the tenancy
 *           service's. A failure to reach the provider is `CustomHostnamesUnavailableError` (retryable).
 * Runtime: isomorphic
 * Governing contract: ADR 0276 (decisions 1 to 4 and 8); ADR 0437 (decision 10); ADR 0263 (ports and drivers);
 *                     STA-3549.
 */
import { Port } from "@stackra/contracts";

import type { CustomHostname } from "#core/types/custom-hostname.type";

/**
 * A scope's custom hostnames at the provider.
 *
 * @example
 * const created = await hostnames.create({ hostname: "shop.acme.example", scopeId });
 * const now = await hostnames.get(created.id); // poll until now?.state === "active"
 */
export abstract class CustomHostnames extends Port {
  /**
   * Creates `input.hostname` for the scope `input.scopeId` and answers it with the records to add; creating a host
   * name the provider already has for the same scope answers that one.
   *
   * @throws CustomHostnameInvalidError when the host name or the scope id is malformed.
   * @throws CustomHostnameTakenError when another scope already holds the host name.
   */
  abstract create(input: {
    readonly hostname: string;
    readonly scopeId: string;
  }): Promise<CustomHostname>;

  /** The custom hostname with the provider id `id`, or `undefined` when the provider has none. */
  abstract get(id: string): Promise<CustomHostname | undefined>;

  /** Deletes the custom hostname with the provider id `id`; deleting one that is gone succeeds. */
  abstract remove(id: string): Promise<void>;
}
