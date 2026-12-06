/**
 * Stackra file contract:
 * Purpose: `runFileSystemConformance(make, options?)`, the shared `FileSystem` conformance suite of @stackra/filesystem: every driver of the
 *          port runs it, on the engine target and on the Workers target (ADR 0542 conformance plan). The cases:
 *          - `fs.write-read`: written bytes read back equal, as bytes and as a stream; a string is stored as UTF-8; a
 *            missing file and a `..` key are refused.
 *          - `fs.exists-delete`: `exists` follows `write` and `delete`; `delete` answers whether it removed.
 *          - `fs.stat`: `stat` answers the path, the size and a last-modified time; a missing file is refused.
 *          - `fs.content-type`: `stat` answers the content type written (a disk that stores none, the local disk, skips
 *            it and says so in its file contract).
 *          - `fs.list`: `list` answers exactly the paths under a prefix, sorted, at any depth.
 *          - `fs.move`: `move` leaves the bytes at the new path and none at the old; a missing source is refused.
 *          - `fs.stream-large`: a 10 MiB `writeStream` stores and streams back intact (on R2 and S3, a multipart upload;
 *            Workers' 128 MB isolate never holds it whole).
 * Boundary: a test helper in the `./testing` entry, free of any test framework, so a driver package asserts every
 *           result's `mismatches` empty with its own runner: a memory driver in the unit tier, a Postgres driver over a
 *           disposable database in the integration tier, a Workers driver through Miniflare in the `worker` tier. An
 *           error a case throws is a miss of that case, never a crash of the run. `options.skip` names cases a driver
 *           documents it cannot meet (with the reason in its own file contract). Each case gets a fresh disk from
 *           `make` and writes under its own folder, so a shared bucket never mixes cases.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan); ADR 0269.
 */
import type { FileSystem } from "#contracts/index";
import { FILE_SYSTEM_CONFORMANCE_CASES } from "#testing/constants/file-system-conformance-cases.constant";
import type { FileSystemConformanceResult } from "#testing/types/file-system-conformance-result.type";

/**
 * Runs the suite on a fresh disk over an empty bucket or folder.
 *
 * @example
 * const results = await runFileSystemConformance(make);
 * expect(results.flatMap((result) => result.mismatches)).toEqual([]);
 */
export async function runFileSystemConformance(
  make: () => FileSystem | Promise<FileSystem>,
  options: { readonly skip?: readonly string[] } = {},
): Promise<FileSystemConformanceResult[]> {
  const results: FileSystemConformanceResult[] = [];
  for (const conformance of FILE_SYSTEM_CONFORMANCE_CASES) {
    if (options.skip?.includes(conformance.id) === true) continue;
    let mismatches: string[];
    try {
      mismatches = await conformance.run(await make());
    } catch (error) {
      mismatches = [`threw: ${error instanceof Error ? error.message : String(error)}`];
    }
    results.push({ caseId: conformance.id, mismatches });
  }
  return results;
}
