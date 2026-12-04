/**
 * Stackra file contract:
 * Purpose: `unpackEngineArchive(archive, into)`, unpacks a verified engine archive into an empty folder with the
 *          system `tar` (present on macOS, Linux and WSL2) and returns the engine binary's path inside it (`bin/encore`,
 *          the archive's own layout). The archive is read from the open file handle that was hashed, never by path
 *          again, so it cannot be swapped between the checksum and the unpacking.
 * Boundary: call it only with the handle whose bytes matched the pinned checksum. Refuses to run as root. Starts `tar`
 *           without a shell, reading the archive on standard input, with `--no-same-owner --no-same-permissions` so no
 *           owner or setuid bit from the archive survives; `tar` itself refuses members that climb out of `into`.
 *           Afterwards every entry is checked: no setuid or setgid bit, no link that points outside `into`, and no more
 *           than `MAX_UNPACKED` bytes in all. Runs nothing from the archive.
 * Runtime: node
 * Governing contract: STA-3270 (review findings M3 and L3: unpack what was hashed, defence in depth).
 */
import { spawn } from "node:child_process";
import { existsSync, lstatSync, readdirSync, realpathSync } from "node:fs";
import type { FileHandle } from "node:fs/promises";
import { join, sep } from "node:path";

import { EngineUnavailableError } from "#node/engine/errors/engine-unavailable.error";

/** The engine binary's place inside the vendor's archive. */
const BINARY = join("bin", "encore");

/** Set-user-id and set-group-id mode bits. */
const SETID = 0o6000;

/** Far more than the engine unpacks to (about 450 MB today); more means a wrong archive. */
const MAX_UNPACKED = 2 * 1024 ** 3;

/** Refuses anything under `into` that could reach outside it or run with raised rights. */
function checkTree(into: string): void {
  const root = realpathSync(into);
  let total = 0;
  const walk = (folder: string): void => {
    for (const name of readdirSync(folder)) {
      const path = join(folder, name);
      const stats = lstatSync(path);
      if ((stats.mode & SETID) !== 0)
        throw new EngineUnavailableError(
          `the engine archive holds a setuid or setgid file: ${path}`,
        );
      if (stats.isSymbolicLink()) {
        // A link whose target cannot be resolved points nowhere and is left alone; one that resolves must stay inside.
        let target: string | undefined;
        try {
          target = realpathSync(path);
        } catch {
          target = undefined;
        }
        if (target !== undefined && target !== root && !target.startsWith(`${root}${sep}`))
          throw new EngineUnavailableError(
            `the engine archive holds a link that leaves its folder: ${path}`,
          );
        continue;
      }
      total += stats.size;
      if (total > MAX_UNPACKED)
        throw new EngineUnavailableError("the engine archive unpacks to far more than expected");
      if (stats.isDirectory()) walk(path);
    }
  };
  walk(into);
}

/**
 * Unpacks the archive and returns the binary's path.
 *
 * @param archive - the open handle of the verified `.tar.gz`; read from its start, left open.
 * @param into - an empty folder.
 * @throws EngineUnavailableError when run as root, when `tar` fails, when the result holds a setid file, a link out
 *         of `into` or too many bytes, or when it has no engine binary.
 * @example
 * await unpackEngineArchive(handle, join(dir, "unpack-1")); // ".../unpack-1/bin/encore"
 */
export async function unpackEngineArchive(archive: FileHandle, into: string): Promise<string> {
  if (process.getuid?.() === 0)
    throw new EngineUnavailableError(
      "Stackra does not unpack the engine as root: run it as your own user",
    );
  const stderr: string[] = [];
  const code = await new Promise<number | null>((resolve, reject) => {
    const tar = spawn(
      "tar",
      ["-xzf", "-", "-C", into, "--no-same-owner", "--no-same-permissions"],
      {
        stdio: ["pipe", "ignore", "pipe"],
      },
    );
    tar.on("error", reject);
    tar.stderr.setEncoding("utf8").on("data", (line: string) => stderr.push(line));
    tar.on("close", resolve);
    // From byte 0 of the very file that was hashed; `autoClose: false` leaves the handle to the caller.
    const input = archive.createReadStream({ start: 0, autoClose: false });
    input.on("error", reject);
    tar.stdin.on("error", () => {}); // tar may stop reading early on a bad archive; its exit code says so
    input.pipe(tar.stdin);
  }).catch((error: unknown) => {
    throw new EngineUnavailableError(
      `could not unpack the engine archive: ${(error as Error).message}`,
    );
  });
  if (code !== 0)
    throw new EngineUnavailableError(
      `could not unpack the engine archive (tar exited ${code}): ${stderr.join("").trim()}`,
    );
  checkTree(into);
  const binary = join(into, BINARY);
  if (!existsSync(binary))
    throw new EngineUnavailableError(
      "the engine archive holds no engine binary where it should be",
    );
  return binary;
}
