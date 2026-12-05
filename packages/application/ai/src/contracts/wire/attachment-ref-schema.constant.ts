/**
 * Stackra file contract:
 * Purpose: `ATTACHMENT_REF_SCHEMA`, the zod schema of one attachment a `send` message names: the id the product's
 *          `FileStore` gave the upload, its file name, its media type and its size in bytes.
 * Boundary: a zod constant. A reference only: the bytes never travel in the envelope and the reference is never a
 *           public link (the approved kit plan, section 5: `attachments.storage` is the product's own). The server
 *           checks the id belongs to the sender before the model sees the file. The id is a well-formed store key
 *           (`isStoreKey`: slash-separated segments, never `..`), at most the wire's id length.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 11); the approved kit plan, sections 5 and 8.1.
 */
import { z } from "zod";

import { isStoreKey } from "#contracts/functions/is-store-key.function";
import { ASSISTANT_WIRE_LIMITS } from "#contracts/wire/assistant-wire-limits.constant";

/** One attachment reference. */
export const ATTACHMENT_REF_SCHEMA = z.strictObject({
  // The id is the `FileStore` key (`att/<uuid>`), so it takes the store's key rule, slashes included.
  id: z.string().min(1).max(ASSISTANT_WIRE_LIMITS.idLength).refine(isStoreKey),
  name: z.string().min(1).max(255),
  mediaType: z.string().regex(/^[\w.+-]+\/[\w.+-]+$/),
  bytes: z.number().int().min(0),
});
