/**
 * Stackra file contract:
 * Purpose: `enginePlace(options?)`, the pinned engine's places on this machine (`EnginePlace`): the platform build,
 *          the cache folder, the archive's address (`STACKRA_ENGINE_HOST` or the vendor's host) and its pinned
 *          checksum.
 * Boundary: pure apart from reading `process` and `os.homedir()` when `options` leaves them out. Refuses, by name, a
 *           platform with no engine build, a version with no pinned checksum and a mirror that is not https (plain
 *           http only on this machine), before anything is downloaded.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, ruling 6 and step 8; questionnaire V3 (no guessing a platform).
 */
import { homedir } from "node:os";

import { ENGINE_CHECKSUMS } from "#node/engine/constants/engine-checksums.constant";
import { ENGINE_RELEASE_HOST } from "#node/engine/constants/engine-release-host.constant";
import { ENGINE_VERSION } from "#node/engine/constants/engine-version.constant";
import { EngineUnavailableError } from "#node/engine/errors/engine-unavailable.error";
import { engineArchiveUrl } from "#node/engine/functions/engine-archive-url.function";
import { engineCacheBase } from "#node/engine/functions/engine-cache-base.function";
import { engineCacheDir } from "#node/engine/functions/engine-cache-dir.function";
import { engineTarget } from "#node/engine/functions/engine-target.function";
import { secureOrigin } from "#node/engine/functions/secure-origin.function";
import type { EngineOptions } from "#node/engine/types/engine-options.type";
import type { EnginePlace } from "#node/engine/types/engine-place.type";

/** A SHA-256 as the table must hold it; anything else (a placeholder, a typo) is refused. */
const SHA256 = /^[0-9a-f]{64}$/;

/**
 * The pinned engine's places.
 *
 * @param options - the machine's inputs; each defaults to the real one.
 * @throws EngineUnavailableError on a platform with no engine build, or a version with no valid pinned checksum.
 * @example
 * enginePlace().dir; // "/Users/ana/.cache/stackra/engine/1.58.10"
 */
export function enginePlace(options: EngineOptions = {}): EnginePlace {
  const env = options.env ?? process.env;
  const version = options.version ?? ENGINE_VERSION;
  const platform = options.platform ?? process.platform;
  const arch = options.arch ?? process.arch;
  const target = engineTarget(platform, arch);
  if (target === undefined)
    throw new EngineUnavailableError(
      `the engine has no build for ${platform} ${arch}: Stackra runs it on macOS and Linux (arm64 and x64); ` +
        "on Windows use WSL2",
    );
  const sha256 = (options.checksums ?? ENGINE_CHECKSUMS)[version]?.[target];
  if (sha256 === undefined || !SHA256.test(sha256))
    throw new EngineUnavailableError(
      `this Stackra has no pinned checksum for engine ${version} on ${target}, so it will not download or run it: ` +
        "add the vendor's published SHA-256 to ENGINE_CHECKSUMS",
    );
  const host = env["STACKRA_ENGINE_HOST"] || ENGINE_RELEASE_HOST;
  // The checksum guards the bytes; https keeps what is fetched, and from where, private on the way.
  if (!secureOrigin(host))
    throw new EngineUnavailableError(
      `STACKRA_ENGINE_HOST must be an https:// address (plain http is allowed only on this machine), not ${host}`,
    );
  const home = options.home ?? homedir();
  const { base, defaultBase } = engineCacheBase(env, home);
  return {
    version,
    target,
    dir: engineCacheDir(env, home, version),
    base,
    defaultBase,
    url: engineArchiveUrl(host, version, target),
    sha256,
  };
}
