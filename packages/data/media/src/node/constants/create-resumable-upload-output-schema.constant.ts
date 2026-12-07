/**
 * Stackra file contract:
 * Purpose: `CREATE_RESUMABLE_UPLOAD_OUTPUT_SCHEMA`, the zod schema this package ships for
 *          `CreateResumableUploadOutput`: the token, the tus server's creation URL with the headers that start the
 *          upload, and the expiry as an ISO 8601 date-time on the wire.
 * Boundary: `CreateResumableUploadOutput.create` builds with it, in place of a generated schema. Unlike the signed
 *           upload's answer it has no `method`: the tus uploader always starts with a `POST`. `expiresAt` uses the
 *           `isoDateTime` codec, the one gen uses for a `Date`.
 * Runtime: isomorphic
 * Governing contract: ADR 0222 (decision 2: tus uploads); ADR 0294 (decision 26: a package ships its own `X$`);
 *                     ADR 0095 as amended.
 */
import { isoDateTime } from "@stackra/validation";
import { z } from "zod";

import { Upload } from "#core/values/upload.value";

/** The shipped `CreateResumableUploadOutput$`. */
export const CREATE_RESUMABLE_UPLOAD_OUTPUT_SCHEMA = z.object({
  upload: Upload.schema,
  url: z.string().min(1),
  headers: z.record(z.string(), z.string()),
  expiresAt: isoDateTime(),
});
