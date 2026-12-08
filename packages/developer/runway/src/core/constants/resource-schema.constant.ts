/**
 * Stackra file contract:
 * Purpose: `RESOURCE_SCHEMA`, one managed resource of the root runway's `resources`: its kind, the Postgres engine and
 *          version and a size per environment; for a `service_principal` (STA-3586), the calling service's
 *          `<product>.<member>` key, its `svc_` public id (the one OS access grants name), the tenant it is bound to,
 *          if any, and `caller`, the member of this repository that calls with it (absent when another repository
 *          owns the caller, so this one only accepts it). `reason` was removed (STA-2028): ADR 0493's reason rule is
 *          the workloads'. A Postgres database on a Figentra Data cluster (ADR 0544 decision 6) takes
 *          `engine: figentra-data` and its `data` block.
 * Boundary: internal; the root runway schema composes it. Strict. The engine is Postgres's alone; `key`, `id`,
 *           `scopeId` and `caller` are a service principal's alone, which takes no engine, version or size. A kind
 *           outside `ResourceKind` (Kafka, OpenSearch, SES are reserved) is refused naming ADR 0493. The id forms are
 *           the ones `@stackra/identity`'s `ServicePrincipalsConfig$` checks, so a rendered row always parses there.
 *           `data` is required with `engine: figentra-data` and refused with any other engine; its fields are
 *           `DATA_DATABASE_SCHEMA`'s, checked strictly by `parseDataDatabase` when `runway data` reads it (the root
 *           schema keeps it an object so the canonical JSON Schema stays small).
 * Runtime: isomorphic
 * Governing contract: ADR 0493 (decisions 1, 3 and 5), ADR 0238 (RDS by default, Aurora optional); ADR 0209
 *                     (decision 3); ADR 0135 (public ids); STA-3586; ADR 0544 (decision 6; proposed, STA-3616).
 */
import { Enum } from "@stackra/contracts";
import { z } from "zod";

import { KEY_SCHEMA } from "#core/constants/key-schema.constant";
import { SIZE_BY_ENVIRONMENT_SCHEMA } from "#core/constants/size-by-environment-schema.constant";
import { ResourceKind } from "#core/enums/resource-kind.enum";

/**
 * The 26 Crockford base32 characters after a public id's prefix, either case (ADR 0135 decision 1). Spelt in both
 * cases rather than with the `i` flag, since a JSON Schema `pattern` carries no flags and the canonical file must say
 * the same thing; the prefix is lower case, as every id Stackra mints writes it.
 */
const BODY = "[0-9a-hjkmnp-tv-zA-HJKMNP-TV-Z]{26}";

/** The fields only a service principal takes. */
const PRINCIPAL_FIELDS = ["key", "id", "scopeId", "caller"] as const;

/** One managed resource. */
export const RESOURCE_SCHEMA = z
  .strictObject({
    kind: z.enum(Enum.values(ResourceKind) as [ResourceKind, ...ResourceKind[]], {
      error: `Expected ${Enum.values(ResourceKind).join(", ")}; kafka, opensearch and ses are reserved (ADR 0493)`,
    }),
    engine: z.enum(["rds", "aurora", "figentra-data"]).optional(),
    version: z
      .string()
      .regex(/^[0-9]+(\.[0-9]+)?$/, "Expected a major version such as 17")
      .optional(),
    size: SIZE_BY_ENVIRONMENT_SCHEMA.optional(),
    // A Figentra Data database's block (ADR 0544 decision 6); DATA_DATABASE_SCHEMA checks its fields.
    data: z.record(z.string(), z.unknown()).optional(),
    // A service principal's calling service, as OS access grants and `identity.service_principals` name it.
    key: z
      .string()
      .regex(/^[a-z][a-z0-9_-]*\.[a-z][a-z0-9_-]*$/, "Expected <product>.<member> (pay.payments)")
      .optional(),
    // Its public id: what the OS access grants (`service-grants.json`) give a role to.
    id: z
      .string()
      .regex(
        new RegExp(`^svc_${BODY}$`),
        "Expected a service principal id (svc_ and 26 characters)",
      )
      .optional(),
    // The tenant a tenant-bound principal belongs to; absent for a platform principal.
    scopeId: z
      .string()
      .regex(new RegExp(`^[a-z]{2,6}_${BODY}$`), "Expected a public id (scp_ and 26 characters)")
      .optional(),
    // The member of this repository that calls with the principal: Runway creates its account and writes its key.
    caller: KEY_SCHEMA.optional(),
  })
  .superRefine((resource, context) => {
    if (resource.kind === ResourceKind.ServicePrincipal) {
      for (const field of ["key", "id"] as const)
        if (resource[field] === undefined)
          context.addIssue({
            code: "custom",
            path: [field],
            message: `A service principal needs its ${field}`,
          });
      for (const field of ["engine", "version", "size", "data"] as const)
        if (resource[field] !== undefined)
          context.addIssue({
            code: "custom",
            path: [field],
            message: `${field} is not a service principal option`,
          });
      return;
    }
    for (const field of PRINCIPAL_FIELDS)
      if (resource[field] !== undefined)
        context.addIssue({
          code: "custom",
          path: [field],
          message: `${field} is a service principal option`,
        });
    if (
      resource.kind !== ResourceKind.Postgres &&
      (resource.engine !== undefined || resource.version !== undefined)
    )
      context.addIssue({
        code: "custom",
        path: ["engine"],
        message: "engine and version are Postgres options",
      });
    if (resource.engine === "figentra-data" && resource.data === undefined)
      context.addIssue({
        code: "custom",
        path: ["data"],
        message: "A figentra-data database needs its data block (ADR 0544 decision 6)",
      });
    if (resource.engine !== "figentra-data" && resource.data !== undefined)
      context.addIssue({
        code: "custom",
        path: ["data"],
        message: "data is a figentra-data option",
      });
  });
