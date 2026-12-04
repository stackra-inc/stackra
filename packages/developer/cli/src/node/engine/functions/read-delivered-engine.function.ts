/**
 * Stackra file contract:
 * Purpose: `readDeliveredEngine(place)`, the binary of a completed delivery in `place.dir`, or undefined. A delivery
 *          is complete only when its record (`delivered.json`, written last, by rename) names this version, this
 *          platform build and the checksum pinned now, and the binary exists. A cache filled under an older checksum
 *          table, or interrupted before its record, counts as not delivered.
 * Boundary: reads two paths; never runs anything. Synchronous, so `resolveTool` can use it.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, step 8 (atomic delivery).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { ENGINE_CACHE_FILES } from "#node/engine/constants/engine-cache-files.constant";
import type { EnginePlace } from "#node/engine/types/engine-place.type";

/**
 * The delivered binary, if the delivery is complete and matches the pins.
 *
 * @param place - the pinned engine's places (`enginePlace`).
 * @example
 * readDeliveredEngine(enginePlace()); // "/Users/ana/.cache/stackra/engine/1.58.10/engine/bin/encore"
 */
export function readDeliveredEngine(place: EnginePlace): string | undefined {
  let record: { version?: unknown; target?: unknown; sha256?: unknown };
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
    record.sha256 !== place.sha256
  )
    return undefined;
  const binary = join(place.dir, ENGINE_CACHE_FILES.binary);
  return existsSync(binary) ? binary : undefined;
}
