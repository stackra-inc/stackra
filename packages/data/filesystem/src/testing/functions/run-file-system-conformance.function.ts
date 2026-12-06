/**
 * Stackra file contract:
 * Purpose: `runFileSystemConformance(make, options?)`, the shared `FileSystem` conformance suite of @stackra/filesystem: every driver of the
 *          port runs it, on the engine target and on the Workers target (ADR 0542 conformance plan). The cases:
 *          - `fs.write-read`: written bytes read back equal, as bytes and as a stream.
 *          - `fs.exists-delete`: `exists` follows `write` and `delete`; `delete` answers whether it removed.
 *          - `fs.stat`: `stat` answers the size, a last-modified time and the content type written.
 *          - `fs.list`: `list` answers exactly the paths under a prefix.
 *          - `fs.move`: `move` leaves the bytes at the new path and none at the old.
 *          - `fs.stream-large`: a 10 MiB `writeStream` stores without buffering it whole (Workers' 128 MB isolate).
 * Boundary: a test helper in the `./testing` entry, free of any test framework, so a driver package asserts every
 *           result's `mismatches` empty with its own runner: a memory driver in the unit tier, a Postgres driver over a
 *           disposable database in the integration tier, a Workers driver through Miniflare in the `worker` tier. An
 *           error a case throws is a miss of that case, never a crash of the run. `options.skip` names cases a driver
 *           documents it cannot meet (with the reason in its own file contract).
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan); ADR 0269.
 */
import type { FileSystem } from "#contracts/index";
import type { FileSystemConformanceResult } from "#testing/types/file-system-conformance-result.type";

/**
 * Runs the suite on a fresh disk over an empty bucket or folder.
 *
 * @throws Error always, until lane `data` (STA-3397) fills it.
 * @example
 * const results = await runFileSystemConformance(make);
 * expect(results.flatMap((result) => result.mismatches)).toEqual([]);
 */
export function runFileSystemConformance(
  _make: () => FileSystem | Promise<FileSystem>,
  _options: { readonly skip?: readonly string[] } = {},
): Promise<FileSystemConformanceResult[]> {
  throw new Error("not implemented in contract: runFileSystemConformance (STA-3397, lane data)");
}
