/**
 * Stackra file contract:
 * Purpose: `SHARED_RECORD_REF_SCHEMA`, the zod schema this package ships for `SharedRecordRef`: a record's kind (a
 *          model key or an item kind) and its public id.
 * Boundary: shape only, ids only, never the record's data. The `source` and `target` fields of the `ShareParty` model
 *           name it through their `@Field` hatch, since `SharedRecordRef` is an interface. The id is checked for the
 *           public id format of any prefix (ADR 0135), never that the record exists.
 * Runtime: isomorphic
 * Governing contract: ADR 0343 (decisions 1 and 2); ADR 0294 (decision 26: a package ships its own `X$`); ADR 0135.
 */
import type { PublicId } from "@stackra/contracts";
import { z, type ZodType } from "zod";

/** The shipped `SharedRecordRef$`. */
export const SHARED_RECORD_REF_SCHEMA = z.object({
  kind: z.string().min(1).max(255),
  id: z
    .string()
    .regex(
      /^[a-z]{2,6}_[0-9a-hjkmnp-tv-z]{26}$/i,
      "Expected a public id: a prefix, an underscore and 26 Crockford base32 characters",
    ) as unknown as ZodType<PublicId, string>,
});
