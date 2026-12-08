/**
 * Stackra file contract:
 * Purpose: `CATALOGUE_OVERLAY_SCHEMA`, the zod shape of a market overlay: its market, its version and its patches.
 * Boundary: data only; a patch is checked loosely here (an id plus any definition fields) and the merged result is
 *           checked whole by `REQUIREMENT_DEFINITION_SCHEMA`, so a patch cannot leave an entry invalid.
 * Runtime: isomorphic
 * Governing contract: STA-3735 ("market packs").
 */
import { z } from "zod";

import { REQUIREMENT_ID_SCHEMA } from "#core/constants/requirement-id-schema.constant";

/** A market pack for the Requirements Center. */
export const CATALOGUE_OVERLAY_SCHEMA = z.strictObject({
  market: z.string().min(1).max(40),
  version: z.string().min(1).max(40),
  patches: z.array(z.looseObject({ id: REQUIREMENT_ID_SCHEMA, removed: z.boolean().optional() })),
});
