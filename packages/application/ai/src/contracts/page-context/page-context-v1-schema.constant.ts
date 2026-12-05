/**
 * Stackra file contract:
 * Purpose: `PAGE_CONTEXT_V1_SCHEMA`, the zod schema of a version 1 page context on the assistant wire: ADR 0490
 *          decision 5's shape with `v: 1` and `locale` required, and no other key.
 * Boundary: a zod constant built from `PAGE_CONTEXT_SCHEMA`'s own fields, so the two cannot drift. Strict: the plan's
 *           `uiActions` is not adopted (the client tool table serves that need, ADR 0538 decision 17), so a context
 *           carrying it is refused. Ids only; the server re-checks every id under the caller (ADR 0490 decision 6).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11 and 17); ADR 0490 (decisions 5 and 6).
 */
import { z } from "zod";

import { PAGE_CONTEXT_SCHEMA } from "#contracts/page-context/page-context-schema.constant";

/** A version 1 page context. */
export const PAGE_CONTEXT_V1_SCHEMA = z.strictObject({
  ...PAGE_CONTEXT_SCHEMA.shape,
  v: z.literal(1),
  locale: PAGE_CONTEXT_SCHEMA.shape.locale.unwrap(),
});
