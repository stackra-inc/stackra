/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./worker` entry of @stackra/filesystem (ADR 0542): the R2 binding disk and its
 *          structural bucket types, until `stackra gen` writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. Runs in a Worker only: it reads `cloudflare:workers`. Imports
 *           `.` and `./contracts` through their aliases; neither imports it.
 * Runtime: worker
 * Governing contract: ADR 0294 (decision 15); ADR 0127 2026-10-24 note (`./worker` entry); ADR 0542.
 */
export { R2FileSystemDriver } from "#worker/drivers/r2-file-system.driver";
export type { R2BucketLike } from "#worker/types/r2-bucket-like.type";
export type { R2MultipartUploadLike } from "#worker/types/r2-multipart-upload-like.type";
export type { R2ObjectLike } from "#worker/types/r2-object-like.type";
