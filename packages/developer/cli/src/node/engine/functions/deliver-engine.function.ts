/**
 * Stackra file contract:
 * Purpose: `deliverEngine(options?)`, makes the pinned engine runnable on this machine and returns it
 *          (`EngineDelivery`). With `STACKRA_ENGINE_BINARY` set it uses that binary, prints the loud override notice
 *          and refuses it unless it reports the pinned version. Otherwise a completed delivery in the per-user cache is
 *          returned as is; if there is none, under the version's cache lock, it downloads the vendor's archive (resuming
 *          a partial one), checks its SHA-256 against the pinned table, unpacks it into a fresh folder, asks the
 *          unpacked binary its version, renames the folder into place and writes the delivery record last.
 * Boundary: writes only inside the version's cache folder and its lock. Order is the safety rule: nothing is
 *           unpacked before the checksum matches, and nothing is run before that (the version probe is the first run).
 *           A failed checksum deletes the download and names both hashes (`EngineChecksumError`); a wrong version
 *           deletes the unpacked folder (`EngineVersionMismatchError`); a failed download keeps its bytes for the next
 *           run. Two runs at once: the second waits on the lock, then returns the first one's delivery.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, ruling 6, step 5 (V6, R16) and step 8; questionnaire E1, V5.
 */
import { randomUUID } from "node:crypto";
import { mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { ENGINE_CACHE_FILES } from "#node/engine/constants/engine-cache-files.constant";
import { ENGINE_RELEASE_CHECK_NOTICE } from "#node/engine/constants/engine-release-check-notice.constant";
import { ENGINE_VERSION } from "#node/engine/constants/engine-version.constant";
import { EngineChecksumError } from "#node/engine/errors/engine-checksum.error";
import { EngineUnavailableError } from "#node/engine/errors/engine-unavailable.error";
import { EngineVersionMismatchError } from "#node/engine/errors/engine-version-mismatch.error";
import { downloadEngineArchive } from "#node/engine/functions/download-engine-archive.function";
import { engineBinaryVersion } from "#node/engine/functions/engine-binary-version.function";
import { engineOverride } from "#node/engine/functions/engine-override.function";
import { engineOverrideNotice } from "#node/engine/functions/engine-override-notice.function";
import { enginePlace } from "#node/engine/functions/engine-place.function";
import { readDeliveredEngine } from "#node/engine/functions/read-delivered-engine.function";
import { sha256File } from "#node/engine/functions/sha256-file.function";
import { unpackEngineArchive } from "#node/engine/functions/unpack-engine-archive.function";
import { withEngineLock } from "#node/engine/functions/with-engine-lock.function";
import type { EngineDelivery } from "#node/engine/types/engine-delivery.type";
import type { EngineOptions } from "#node/engine/types/engine-options.type";

/**
 * The pinned engine, delivered if needed.
 *
 * @param options - the machine's inputs; each defaults to the real one.
 * @throws EngineUnavailableError when the platform has no build, no checksum is pinned, or the archive cannot be
 *         fetched (offline with an empty cache included).
 * @throws EngineChecksumError when the downloaded archive is not the pinned one.
 * @throws EngineVersionMismatchError when the delivered or overriding binary reports another version.
 * @example
 * const { binary } = await deliverEngine({ log: (line) => io.err(`${line}\n`) });
 */
export async function deliverEngine(options: EngineOptions = {}): Promise<EngineDelivery> {
  const env = options.env ?? process.env;
  const version = options.version ?? ENGINE_VERSION;
  const probe = options.probe ?? engineBinaryVersion;
  const log = options.log ?? ((line: string) => process.stderr.write(`${line}\n`));

  const override = engineOverride(env);
  if (override !== undefined) {
    log(engineOverrideNotice(override));
    const found = await probe(override);
    if (found === undefined)
      throw new EngineUnavailableError(
        `STACKRA_ENGINE_BINARY names ${override}, which does not start or report a version`,
      );
    if (found !== version)
      throw new EngineVersionMismatchError(version, found, `the engine at ${override}`);
    return { binary: override, version, source: "override" };
  }

  const place = enginePlace(options);
  const cached = readDeliveredEngine(place);
  if (cached !== undefined) return { binary: cached, version, source: "cache" };

  // The lock sits beside the version's folder, so their parent must exist before the lock can be taken.
  mkdirSync(dirname(place.dir), { recursive: true });
  return withEngineLock(
    `${place.dir}${ENGINE_CACHE_FILES.lockSuffix}`,
    async (): Promise<EngineDelivery> => {
      // Another run may have finished while we waited for the lock.
      const ready = readDeliveredEngine(place);
      if (ready !== undefined) return { binary: ready, version, source: "cache" };

      mkdirSync(place.dir, { recursive: true });
      const partial = join(place.dir, ENGINE_CACHE_FILES.partial);
      log(`stackra: downloading the engine ${version} (${place.target}) from ${place.url}`);
      await downloadEngineArchive(place.url, partial, options.fetch ?? fetch);

      const actual = await sha256File(partial);
      if (actual !== place.sha256) {
        rmSync(partial, { force: true });
        throw new EngineChecksumError(place.url, place.sha256, actual);
      }

      // A fresh folder per attempt, so a half-unpacked earlier attempt never mixes with this one.
      const unpacked = join(place.dir, `unpack-${randomUUID()}`);
      mkdirSync(unpacked);
      try {
        const binary = await unpackEngineArchive(partial, unpacked);
        // The first run of anything from the archive, and only after its checksum matched.
        const found = await probe(binary);
        if (found !== version)
          throw new EngineVersionMismatchError(
            version,
            found ?? "unknown",
            `the engine in ${place.url}`,
          );
        const engine = join(place.dir, ENGINE_CACHE_FILES.engine);
        rmSync(engine, { recursive: true, force: true });
        renameSync(unpacked, engine);
      } finally {
        rmSync(unpacked, { recursive: true, force: true });
      }

      // The record goes last and by rename: a reader sees either no record or a whole one.
      const record = join(place.dir, ENGINE_CACHE_FILES.record);
      const temporary = `${record}.${randomUUID()}`;
      writeFileSync(
        temporary,
        `${JSON.stringify({ version, target: place.target, sha256: place.sha256, url: place.url }, null, 2)}\n`,
      );
      renameSync(temporary, record);
      rmSync(partial, { force: true });

      const binary = readDeliveredEngine(place);
      if (binary === undefined)
        throw new EngineUnavailableError(
          `the engine was unpacked into ${place.dir} but is not there now`,
        );
      log(`stackra: the engine ${version} is ready in ${place.dir}`);
      log(ENGINE_RELEASE_CHECK_NOTICE);
      return { binary, version, source: "download" };
    },
    options.lock,
  );
}
