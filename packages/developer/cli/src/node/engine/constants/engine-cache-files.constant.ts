/**
 * Stackra file contract:
 * Purpose: `ENGINE_CACHE_FILES`, the names inside one engine version's cache folder: the record a completed delivery
 *          writes last, the unpacked engine folder and its binary, the resumable download, and the lock beside the
 *          folder.
 * Boundary: data only; paths are relative to the version's cache folder (`engineCacheDir`), except `lockSuffix`,
 *           which is added to the folder's own path so the lock sits beside it, not inside.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, step 8 (atomic, resumable, safe under two runs).
 */

/** The files of one cached engine version. */
export const ENGINE_CACHE_FILES = {
  /** Written last, by rename: its presence means the delivery is complete and verified. */
  record: "delivered.json",
  /** The unpacked archive; renamed into place in one step. */
  engine: "engine",
  /** The engine binary inside the cache folder (`engine/` plus the archive's own `bin/encore`). */
  binary: "engine/bin/encore",
  /** The download in progress; kept after a failure so the next run resumes it. */
  partial: "archive.tar.gz.partial",
  /** Added to the cache folder's path for the lock folder of `withEngineLock`. */
  lockSuffix: ".lock",
} as const;
