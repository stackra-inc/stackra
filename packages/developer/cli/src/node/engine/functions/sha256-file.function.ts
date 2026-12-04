/**
 * Stackra file contract:
 * Purpose: `sha256File(file)`, the lowercase hex SHA-256 of a file, read in 1 MiB pieces so a 120 MB binary is never
 *          held in memory at once: from an open handle (the archive, hashed and then unpacked from the same handle) or
 *          synchronously from a path (the cached engine binary, checked before its first use in a process).
 * Boundary: reads only. Given a handle, reads it from byte 0 and leaves it open for the caller.
 * Runtime: node
 * Governing contract: STA-3270 (a download checked against a pinned checksum; review finding M3).
 */
import { createHash } from "node:crypto";
import { closeSync, constants, openSync, readSync } from "node:fs";
import type { FileHandle } from "node:fs/promises";

/** The read size. */
const CHUNK = 1024 ** 2;

/**
 * The SHA-256 of an open file, read asynchronously from byte 0; the handle stays open for the caller.
 *
 * @param file - an open handle (the downloaded archive, hashed and then unpacked from the same handle).
 * @example
 * await sha256File(handle); // "1c57b1fd…"
 */
export function sha256File(file: FileHandle): Promise<string>;
/**
 * The SHA-256 of a file at a path, read synchronously; a symbolic link is refused (`O_NOFOLLOW`).
 *
 * @param file - a path (the cached engine binary, checked before its first use in a process).
 * @example
 * sha256File("/home/ana/.cache/stackra/engine/1.58.10/engine/bin/encore"); // "9f86…"
 */
export function sha256File(file: string): string;
/**
 * The file's SHA-256 in lowercase hex, from a handle (a promise) or a path (a string), in 1 MiB pieces.
 *
 * @param file - an open handle (read from its start, asynchronously) or a path (read synchronously, links refused).
 * @example
 * await sha256File(handle); // "1c57b1fd…"
 * sha256File("/home/ana/.cache/stackra/engine/1.58.10/engine/bin/encore"); // "9f86…"
 */
export function sha256File(file: FileHandle | string): Promise<string> | string {
  const hash = createHash("sha256");
  const buffer = Buffer.alloc(CHUNK);
  if (typeof file === "string") {
    const fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW);
    try {
      for (let read = readSync(fd, buffer); read > 0; read = readSync(fd, buffer))
        hash.update(buffer.subarray(0, read));
    } finally {
      closeSync(fd);
    }
    return hash.digest("hex");
  }
  return (async () => {
    for (let position = 0; ;) {
      const { bytesRead } = await file.read(buffer, 0, CHUNK, position);
      if (bytesRead === 0) break;
      hash.update(buffer.subarray(0, bytesRead));
      position += bytesRead;
    }
    return hash.digest("hex");
  })();
}
