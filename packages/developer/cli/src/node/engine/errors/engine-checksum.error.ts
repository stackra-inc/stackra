/**
 * Stackra file contract:
 * Purpose: `EngineChecksumError`, a downloaded engine archive whose SHA-256 is not the pinned one. Its message names
 *          both hashes and the archive's address, so a user can tell a corrupt download from a changed release.
 * Boundary: thrown only after the bad file was deleted; nothing from it was unpacked or run.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, ruling 6 (a download checked against a pinned checksum) and step 8.
 */

/**
 * A downloaded engine archive failed its checksum.
 *
 * @example
 * throw new EngineChecksumError("https://host/encore-1.58.10-linux_amd64.tar.gz", "1c57…", "9f86…");
 */
export class EngineChecksumError extends Error {
  /** The pinned hash. */
  readonly expected: string;

  /** The hash of what arrived. */
  readonly actual: string;

  /**
   * @param url - where the archive came from.
   * @param expected - the pinned SHA-256.
   * @param actual - the SHA-256 of the downloaded bytes.
   */
  constructor(url: string, expected: string, actual: string) {
    super(
      `the engine archive from ${url} failed its checksum and was deleted: expected sha256 ${expected}, got ${actual}. ` +
        "Run the command again; if it fails the same way, the download host serves a different file than the one " +
        "Stackra pins, so do not use it and report it",
    );
    this.name = "EngineChecksumError";
    this.expected = expected;
    this.actual = actual;
  }
}
