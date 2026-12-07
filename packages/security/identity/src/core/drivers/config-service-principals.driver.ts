/**
 * Stackra file contract:
 * Purpose: `ConfigServicePrincipalsDriver` (`config`), the production `ServicePrincipals` of a receiving service: it
 *          answers a verified token's subject from the list `ServicePrincipalsConfig.principals` holds, which runway
 *          renders per receiving service from the principals the OS provisions.
 * Boundary: a read over configuration, built once: the list is fixed for the life of the process, and a changed list
 *           takes effect at the next deploy or config reload. A subject the list does not hold answers `undefined`, so
 *           the call is refused (401); an empty list refuses every service token, as no driver did before. It answers
 *           a copy of the row without its subject, so a caller can never change the list. It imports no Node-only
 *           module and does no I/O, so it runs on every server runtime (Node and the Workers target) from the root
 *           entry. Gen binds it by default in a service that declares `@stackra/app` and `@stackra/identity`.
 * Runtime: isomorphic
 * Governing contract: ADR 0209 (decision 3); ADR 0263 (a driver is named by its class: `config`); ADR 0294 (decision
 *                     19: configuration, not code); STA-3565.
 */
import { Driver } from "@stackra/container";
import type { PublicId } from "@stackra/contracts";

import type { ServicePrincipalsConfig } from "#config/service-principals.config";
import { ServicePrincipals } from "#contracts/index";
import type { ServicePrincipal } from "#contracts/index";

/**
 * Service principals from configuration.
 *
 * @example
 * const principals = new ConfigServicePrincipalsDriver(config);
 * await principals.bySubject("312909075212468632"); // { id: "svc_…", key: "pay.payments" }
 */
export class ConfigServicePrincipalsDriver extends Driver(ServicePrincipals) {
  /** Token subject to its principal, frozen. */
  private readonly principals: ReadonlyMap<string, ServicePrincipal>;

  /**
   * @param config - the service principals configuration; its list is read once, here.
   */
  constructor(config: ServicePrincipalsConfig) {
    super();
    // The shipped schema has checked each id's public-id form, so the plain strings are the typed ids.
    this.principals = new Map(
      config.principals.map(({ subject, id, key, scopeId }): [string, ServicePrincipal] => [
        subject,
        Object.freeze({
          id: id as PublicId<"svc">,
          key,
          ...(scopeId === undefined ? {} : { scopeId: scopeId as PublicId }),
        }),
      ]),
    );
  }

  /** Implements `ServicePrincipals.bySubject`, documented there. */
  bySubject(subject: string): Promise<ServicePrincipal | undefined> {
    return Promise.resolve(this.principals.get(subject));
  }
}
