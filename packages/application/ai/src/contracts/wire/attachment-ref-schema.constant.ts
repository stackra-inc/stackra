/**
 * Stackra file contract:
 * Purpose: `ATTACHMENT_REF_SCHEMA`, the zod schema of one attachment a `send` message names: the id the product's
 *          `FileStore` gave the upload, its file name, its media type and its size in bytes.
 * Boundary: a zod constant. A reference only: the bytes never travel in the envelope and the reference is never a
 *           public link (the approved kit plan, section 5: `attachments.storage` is the product's own). The server
 *           checks the id belongs to the sender before the model sees the file.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 11); the approved kit plan, sections 5 and 8.1.
 */
import { z } from "zod";

import { WIRE_ID_SCHEMA } from "#contracts/wire/wire-id-schema.constant";

/** One attachment reference. */
export const ATTACHMENT_REF_SCHEMA = z.strictObject({
  id: WIRE_ID_SCHEMA,
  name: z.string().min(1).max(255),
  mediaType: z.string().regex(/^[\w.+-]+\/[\w.+-]+$/),
  bytes: z.number().int().min(0),
});
