/**
 * Stackra file contract:
 * Purpose: `unpackEngineArchive(archive, into)`, unpacks a verified engine archive into an empty folder with the
 *          system `tar` (present on macOS, Linux and WSL2), the same way the vendor's install script does, and returns
 *          the engine binary's path inside it (`bin/encore`, the archive's own layout).
 * Boundary: call it only on an archive whose checksum matched. Starts `tar` without a shell; `tar` refuses members
 *           that climb out of `into` (`..`) and strips leading slashes by default on both BSD and GNU tar. Runs
 *           nothing from the archive.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, step 8.
 */
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";

import { EngineUnavailableError } from "#node/engine/errors/engine-unavailable.error";

/** The engine binary's place inside the vendor's archive. */
const BINARY = join("bin", "encore");

/**
 * Unpacks the archive and returns the binary's path.
 *
 * @param archive - the verified `.tar.gz`.
 * @param into - an empty folder.
 * @throws EngineUnavailableError when `tar` fails or the archive has no engine binary.
 * @example
 * await unpackEngineArchive(archive, join(dir, "unpack-1")); // ".../unpack-1/bin/encore"
 */
export async function unpackEngineArchive(archive: string, into: string): Promise<string> {
  try {
    await promisify(execFile)("tar", ["-xzf", archive, "-C", into]);
  } catch (error) {
    throw new EngineUnavailableError(
      `could not unpack the engine archive ${archive}: ${(error as Error).message}`,
    );
  }
  const binary = join(into, BINARY);
  if (!existsSync(binary))
    throw new EngineUnavailableError(`the engine archive ${archive} holds no ${BINARY}`);
  return binary;
}
