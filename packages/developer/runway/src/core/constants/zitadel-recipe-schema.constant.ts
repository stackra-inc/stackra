/**
 * Stackra file contract:
 * Purpose: `ZITADEL_RECIPE_SCHEMA`, the shape of a Compose stack's `zitadel` block, the inputs of the `zitadel` recipe
 *          (STA-3273): the public `domain` (`{environment}` allowed), the `database` (a `figentra-data` resource of
 *          the same runway), and optional overrides of the image, the pool size, the host network that routes to
 *          the database, the memory limit, Login V2, and the vault names of the master key and the bootstrap token.
 * Boundary: validation only, isomorphic; it fills `ZITADEL_RECIPE`'s defaults. A secret is a NAME only. The image must
 *           be pinned by digest, as every Compose stack image is.
 * Runtime: isomorphic
 * Governing contract: ADR 0173 (secrets are names); ADR 0544 (Figentra Data); STA-3273.
 */
import { z } from "zod";

import { ZITADEL_RECIPE } from "#core/constants/zitadel-recipe.constant";

/** A lower-case key: a resource or a host network. */
const KEY = z.string().regex(/^[a-z][a-z0-9-]*$/, "Expected a lower-case name (a-z, 0-9, -)");

/** A vault secret name. */
const SECRET_NAME = z
  .string()
  .regex(/^[A-Z][A-Z0-9_]*$/, "Expected an upper-case vault secret name (A-Z, 0-9, _)");

/** The `zitadel` block of a recipe stack. */
export const ZITADEL_RECIPE_SCHEMA = z.strictObject({
  // The host users reach ZITADEL on; `{environment}` is replaced by the stack's environment.
  domain: z
    .string()
    .regex(
      /^(?:[a-z0-9{}-]+\.)+[a-z]{2,}$/,
      "Expected a lower-case host name such as id.{environment}.example.com",
    ),
  // The `figentra-data` resource whose database ZITADEL uses.
  database: KEY,
  image: z
    .string()
    .regex(
      /^[^\s@]+@sha256:[\da-f]{64}$/,
      "Expected an image pinned by digest (<repository>[:tag]@sha256:<64 hex>)",
    )
    .default(ZITADEL_RECIPE.image),
  maxOpenConnections: z.int().min(2).max(200).default(ZITADEL_RECIPE.maxOpenConnections),
  // A network the host declares that routes to the database cluster, when the ingress network does not.
  network: KEY.optional(),
  memory: z
    .string()
    .regex(/^\d+[kmg]$/, "Expected a memory limit such as 512m or 1g")
    .default(ZITADEL_RECIPE.memory),
  loginV2: z.boolean().default(ZITADEL_RECIPE.loginV2),
  masterKey: SECRET_NAME.default(ZITADEL_RECIPE.masterKey),
  bootstrapOutput: SECRET_NAME.default(ZITADEL_RECIPE.bootstrapOutput),
});
