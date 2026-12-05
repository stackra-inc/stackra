/**
 * Stackra file contract:
 * Purpose: `BlocksPart`, the data of one `data-blocks` part: `v: 1`, `catalogue: "1.0"` and the answer document's
 *          top-level `blocks`.
 * Boundary: a type only, inferred from `BLOCKS_PART_SCHEMA`.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 22).
 */
import type { z } from "zod";

import type { BLOCKS_PART_SCHEMA } from "#contracts/wire/blocks-part-schema.constant";

/** The data of a `data-blocks` part. */
export type BlocksPart = z.infer<typeof BLOCKS_PART_SCHEMA>;
