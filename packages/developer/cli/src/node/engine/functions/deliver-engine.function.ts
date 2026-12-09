/**
 * Stackra file contract:
 * Purpose: `deliverEngine(options?)`, makes the pinned engine runnable on this machine and returns it
 *          (`EngineDelivery`). With `STACKRA_ENGINE_BINARY` set it uses that binary, prints the loud override notice
 *          and refuses it unless it reports the pinned version. Otherwise a completed delivery in the per-user cache is
 *          returned as is; if there is none, under the version's cache lock, it downloads the vendor's archive (resuming
 *          a partial one), checks its SHA-256 against the pinned table, unpacks it into a fresh folder, asks the
 *          unpacked binary its version, renames the folder into place and writes the delivery record last, with the
 *          unpacked binary's own SHA-256 so every later first use re-checks it (`readDeliveredEngine`).
 * Boundary: writes only inside the version's cache folder and its lock, after `secureEngineCache` has made or
 *           checked every folder (mode 0700, the user's own, no links, not shared-writable). Order is the safety rule:
 *           the archive is opened once (no links followed), hashed and unpacked from that one handle, so nothing is
 *           unpacked before the checksum matches and nothing swapped in between; nothing is run before that (the
 *           version probe is the first run, and a binary that does not start is reported as such).
 *           A failed checksum deletes the download and names both hashes (`EngineChecksumError`); a wrong version
 *           deletes the unpacked folder (`EngineVersionMismatchError`); a failed download keeps its bytes for the next
 *           run. Two runs at once: the second waits on the lock, then returns the first one's delivery.
 * Runtime: node
 * Governing contract: STA-3270 (the pinned engine delivery, one engine path, the exact pin; review findings M2, M3,
 *                     L5); ADR 0260 (amendment 2026-12-09, STA-3923: the archive request is timed).
 */
import { randomUUID } from "node:crypto";
import { constants, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { open } from "node:fs/promises";
import { join } from "node:path";

import { CLI_OUTBOUND_TIMEOUTS } from "#node/constants/cli-outbound-timeouts.constant";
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
import { secureEngineCache } from "#node/engine/functions/secure-engine-cache.function";
import { sha256File } from "#node/engine/functions/sha256-file.function";
import { unpackEngineArchive } from "#node/engine/functions/unpack-engine-archive.function";
import { withEngineLock } from "#node/engine/functions/with-engine-lock.function";
import { cliFetch } from "#node/functions/cli-fetch.function";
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

  // Every folder up to the version's is made (0700) and checked before the lock, which sits beside it, is taken.
  secureEngineCache(place, true);
  return withEngineLock(
    `${place.dir}${ENGINE_CACHE_FILES.lockSuffix}`,
    async (): Promise<EngineDelivery> => {
      // Another run may have finished while we waited for the lock.
      const ready = readDeliveredEngine(place);
      if (ready !== undefined) return { binary: ready, version, source: "cache" };

      const partial = join(place.dir, ENGINE_CACHE_FILES.partial);
      log(`stackra: downloading the engine ${version} (${place.target}) from ${place.url}`);
      await downloadEngineArchive(
        place.url,
        partial,
        options.fetch ??
          cliFetch("cli.engine_download", options.timeout ?? CLI_OUTBOUND_TIMEOUTS.engineDownload),
        options.download,
      );

      // One handle for both steps: what is unpacked is exactly what was hashed.
      const archive = await open(partial, constants.O_RDONLY | constants.O_NOFOLLOW);
      let binarySha256: string;
      try {
        const actual = await sha256File(archive);
        if (actual !== place.sha256) {
          rmSync(partial, { force: true });
          throw new EngineChecksumError(place.url, place.sha256, actual);
        }

        // A fresh folder per attempt, so a half-unpacked earlier attempt never mixes with this one.
        const unpacked = join(place.dir, `unpack-${randomUUID()}`);
        mkdirSync(unpacked, { mode: 0o700 });
        try {
          const binary = await unpackEngineArchive(archive, unpacked);
          // The first run of anything from the archive, and only after its checksum matched.
          const found = await probe(binary);
          if (found === undefined)
            throw new EngineUnavailableError(
              `the engine ${version} does not start on this machine (${place.target}): ` +
                "check that the system has what the engine needs (Linux builds need glibc 2.31 or newer)",
            );
          if (found !== version)
            throw new EngineVersionMismatchError(version, found, `the engine in ${place.url}`);
          binarySha256 = sha256File(binary);
          const engine = join(place.dir, ENGINE_CACHE_FILES.engine);
          rmSync(engine, { recursive: true, force: true });
          renameSync(unpacked, engine);
        } finally {
          rmSync(unpacked, { recursive: true, force: true });
        }
      } finally {
        await archive.close();
      }

      // The record goes last and by rename: a reader sees either no record or a whole one.
      const record = join(place.dir, ENGINE_CACHE_FILES.record);
      const temporary = `${record}.${randomUUID()}`;
      writeFileSync(
        temporary,
        `${JSON.stringify({ version, target: place.target, sha256: place.sha256, binarySha256, url: place.url }, null, 2)}\n`,
        { mode: 0o600 },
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
