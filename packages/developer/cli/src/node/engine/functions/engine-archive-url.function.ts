/**
 * Stackra file contract:
 * Purpose: `engineArchiveUrl(host, version, target)`, the address of one official engine archive, in the form the
 *          vendor's install script uses for a pinned version: `<host>/encore-<version>-<target>.tar.gz`.
 * Boundary: pure. A trailing slash on `host` is dropped, so a mirror may be written either way.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, step 8; questionnaire V5 (a host setting for mirrors).
 */
import type { EngineTarget } from "#node/engine/types/engine-target.type";

/**
 * The archive's address.
 *
 * @param host - the release host or a mirror (`ENGINE_RELEASE_HOST`, `STACKRA_ENGINE_HOST`).
 * @param version - the engine version.
 * @param target - the platform build.
 * @example
 * engineArchiveUrl("https://mirror.test/", "1.58.10", "linux_amd64");
 * // "https://mirror.test/encore-1.58.10-linux_amd64.tar.gz"
 */
export function engineArchiveUrl(host: string, version: string, target: EngineTarget): string {
  return `${host.replace(/\/+$/, "")}/encore-${version}-${target}.tar.gz`;
}
