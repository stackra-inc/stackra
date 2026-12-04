/**
 * Stackra file contract:
 * Purpose: `sha256File(path)`, the lowercase hex SHA-256 of a file, read as a stream so a 60 MB archive is never held
 *          in memory at once.
 * Boundary: reads the file only.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, ruling 6 (a download checked against a pinned checksum).
 */
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";

/**
 * The file's SHA-256.
 *
 * @param path - the file.
 * @example
 * await sha256File("/tmp/encore.tar.gz"); // "1c57b1fd…"
 */
export async function sha256File(path: string): Promise<string> {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk as Buffer);
  return hash.digest("hex");
}
