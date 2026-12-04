/**
 * Stackra file contract:
 * Purpose: `readDeliveredEngine(place)`, the binary of a completed delivery in `place.dir`, or undefined. A delivery
 *          is complete only when the cache folders pass `secureEngineCache`, its record (`delivered.json`, written last,
 *          by rename) names this version, this platform build and the archive checksum pinned now, and the binary's
 *          own SHA-256 matches the one the record took when it was unpacked. That binary hash is checked again before
 *          the first use in each process (and again whenever the file changes), so a binary changed after delivery
 *          is never run. A cache filled under an
 *          older checksum table, or interrupted before its record, counts as not delivered.
 * Boundary: reads the cache; never runs anything. Synchronous, so `resolveTool` can use it (one hash of about 120 MB
 *           per process, then remembered). Throws only for a cache folder that cannot be trusted.
 * Runtime: node
 * Governing contract: STA-3270 (atomic delivery; review finding M3).
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { ENGINE_CACHE_FILES } from "#node/engine/constants/engine-cache-files.constant";
import { secureEngineCache } from "#node/engine/functions/secure-engine-cache.function";
import { sha256File } from "#node/engine/functions/sha256-file.function";
import type { EnginePlace } from "#node/engine/types/engine-place.type";

/** Binaries already checked in this process, keyed by path, hash, size and change time, so a run hashes each one
 * once and any later change to the file makes it hashed again. */
const CHECKED = new Set<string>();

/**
 * The delivered binary, if the delivery is complete, matches the pins and is unchanged.
 *
 * @param place - the pinned engine's places (`enginePlace`).
 * @throws EngineUnavailableError when a cache folder is owned by another user, shared-writable or a link.
 * @example
 * readDeliveredEngine(enginePlace()); // "/Users/ana/.cache/stackra/engine/1.58.10/engine/bin/encore"
 */
export function readDeliveredEngine(place: EnginePlace): string | undefined {
  if (!secureEngineCache(place, false)) return undefined;
  let record: { version?: unknown; target?: unknown; sha256?: unknown; binarySha256?: unknown };
  try {
    record = JSON.parse(
      readFileSync(join(place.dir, ENGINE_CACHE_FILES.record), "utf8"),
    ) as typeof record;
  } catch {
    return undefined;
  }
  if (
    record.version !== place.version ||
    record.target !== place.target ||
    record.sha256 !== place.sha256 ||
    typeof record.binarySha256 !== "string"
  )
    return undefined;
  const binary = join(place.dir, ENGINE_CACHE_FILES.binary);
  if (!existsSync(binary)) return undefined;
  const { size, mtimeMs, ctimeMs } = statSync(binary);
  const key = `${binary}:${record.binarySha256}:${size}:${mtimeMs}:${ctimeMs}`;
  if (!CHECKED.has(key)) {
    let actual: string;
    try {
      actual = sha256File(binary);
    } catch {
      return undefined; // a link where the binary should be, or unreadable: not delivered
    }
    // A changed binary counts as not delivered, so the next delivery replaces it from a verified archive.
    if (actual !== record.binarySha256) return undefined;
    CHECKED.add(key);
  }
  return binary;
}
