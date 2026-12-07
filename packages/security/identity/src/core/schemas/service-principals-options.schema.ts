/**
 * Stackra file contract:
 * Purpose: `ServicePrincipalsOptions`, the shape of `ServicePrincipalsConfig`: the service principals this service
 *          accepts calls from, each found by its token subject.
 * Boundary: a shape class; it registers this package's own schema (`SERVICE_PRINCIPALS_CONFIG_SCHEMA`) when the module
 *           loads. Ids and names only, never a key or a token: the calling service proves who it is with its own
 *           signed token, which the receiver verifies by JWKS before this list is read. Empty until runway renders the
 *           list per receiving service, and empty refuses every service token.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 19 and 26); ADR 0209 (decision 3); STA-3565.
 */
import { Field, registerSchemas, Schema } from "@stackra/validation";

import { SERVICE_PRINCIPALS_CONFIG_SCHEMA } from "#core/constants/service-principals-config-schema.constant";
import type { ConfiguredServicePrincipal } from "#core/types/configured-service-principal.type";

/**
 * The service principals settings.
 *
 * @example
 * export class ServicePrincipalsConfig extends BaseServicePrincipalsConfig {
 *   override principals = [
 *     { subject: "312909075212468632", id: "svc_01j9z3k4m5n6p7q8r9s0t1v2w5", key: "pay.payments" },
 *   ];
 * }
 */
export class ServicePrincipalsOptions extends Schema {
  /** The principals this service accepts, one row per calling service; a subject appears once. */
  // reason: a list of objects with public-id rules, which the shipped schema states
  @Field(SERVICE_PRINCIPALS_CONFIG_SCHEMA.shape.principals)
  principals: ConfiguredServicePrincipal[] = [];
}

registerSchemas([[ServicePrincipalsOptions, SERVICE_PRINCIPALS_CONFIG_SCHEMA]]);
