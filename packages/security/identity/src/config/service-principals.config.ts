/**
 * Stackra file contract:
 * Purpose: `ServicePrincipalsConfig`, the configuration of the config-backed `ServicePrincipals` driver (key
 *          `identity.service_principals`): the service principals a receiving service accepts calls from.
 * Boundary: a configuration class over `ServicePrincipalsOptions` with no env map; runway's
 *           `config.identity.service_principals` layer renders the list per receiving service from the principals the
 *           OS provisions (one per calling service, with its ZITADEL service account's user id), and an operator may
 *           change it without a code change. Read by `ConfigServicePrincipalsDriver` only. It holds no secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 19 and 20); ADR 0209 (decision 3); STA-3565.
 */
import { Config } from "@stackra/config";

import { ServicePrincipalsOptions } from "#core/schemas/service-principals-options.schema";

/**
 * The service principals configuration.
 *
 * @example
 * import { ServicePrincipalsConfig as BaseServicePrincipalsConfig } from "@stackra/identity";
 *
 * export class ServicePrincipalsConfig extends BaseServicePrincipalsConfig {
 *   override principals = [
 *     { subject: "312909075212468632", id: "svc_01j9z3k4m5n6p7q8r9s0t1v2w5", key: "pay.payments" },
 *   ];
 * }
 */
export class ServicePrincipalsConfig extends Config({ schema: ServicePrincipalsOptions }) {}
