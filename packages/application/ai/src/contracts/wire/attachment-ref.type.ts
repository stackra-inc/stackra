/**
 * Stackra file contract:
 * Purpose: `AttachmentRef`, one attachment a `send` message names: `id` (from the product's `FileStore`), `name`,
 *          `mediaType` and `bytes`.
 * Boundary: a type only, inferred from `ATTACHMENT_REF_SCHEMA`, so the schema is the one source of the shape.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 11).
 */
import type { z } from "zod";

import type { ATTACHMENT_REF_SCHEMA } from "#contracts/wire/attachment-ref-schema.constant";

/** One attachment reference. */
export type AttachmentRef = z.infer<typeof ATTACHMENT_REF_SCHEMA>;
