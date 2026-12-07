/**
 * Stackra file contract:
 * Purpose: `SHARE_ITEM_TERMS_SCHEMA`, the zod schema this package ships for `ShareItemTerms`: what revocation does to
 *          a received copy of one item kind, and whether the receiving tenant may edit its copy.
 * Boundary: shape only. The `items` field of the `ShareParty` model names it through its `@Field` hatch, since
 *           `ShareItemTerms` is an interface; the revocation codes are `RevokedCopy`'s.
 * Runtime: isomorphic
 * Governing contract: ADR 0343 (decisions 3 and 5); ADR 0294 (decision 26: a package ships its own `X$`).
 */
import { Enum } from "@stackra/contracts";
import { z } from "zod";

import { RevokedCopy } from "#core/enums/revoked-copy.enum";

/** The shipped `ShareItemTerms$`. */
export const SHARE_ITEM_TERMS_SCHEMA = z.object({
  onRevoke: z.enum(Enum.values(RevokedCopy)),
  receiverWritable: z.boolean(),
});
