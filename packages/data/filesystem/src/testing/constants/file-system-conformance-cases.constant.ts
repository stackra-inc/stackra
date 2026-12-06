/**
 * Stackra file contract:
 * Purpose: `FILE_SYSTEM_CONFORMANCE_CASES`, the cases of the shared `FileSystem` suite, in the order they run:
 *          `fs.write-read`, `fs.exists-delete`, `fs.stat`, `fs.content-type`, `fs.list`, `fs.move` and
 *          `fs.stream-large` (each documented on `runFileSystemConformance`).
 * Boundary: data and the case bodies only, free of any test framework: each case answers its mismatches in words. Every
 *           case writes under its own folder (`conformance/<case>/`), so a disk shared between cases (one bucket)
 *           never mixes them. Missing files are recognised by the error being thrown at all, never by its message.
 *           Bytes are compared whole for the small cases and by length plus sampled positions for the large one, so
 *           the suite itself holds no second copy of 10 MiB.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan); ADR 0413 (streamed
 *                     writes).
 */
import type { FileSystem } from "#contracts/index";
import type { FileSystemConformanceCase } from "#testing/types/file-system-conformance-case.type";

/** The size the large-stream case writes: 10 MiB, above one 8 MiB multipart part. */
const LARGE = 10 * 1024 * 1024;

/** The chunk the large-stream case yields at a time: 1 MiB. */
const CHUNK = 1024 * 1024;

/** The byte at `position` of the large file: a pattern that differs between neighbouring chunks. */
const patternAt = (position: number): number =>
  (position * 31 + Math.floor(position / CHUNK)) % 251;

/** The mismatch of `got` against `want`; empty when equal. */
function same(label: string, got: unknown, want: unknown): string[] {
  return JSON.stringify(got) === JSON.stringify(want)
    ? []
    : [`${label}: expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`];
}

/** Every byte a stream yields, joined. */
async function drain(stream: ReadableStream<Uint8Array>): Promise<number[]> {
  const bytes: number[] = [];
  const reader = stream.getReader();
  for (let next = await reader.read(); !next.done; next = await reader.read())
    bytes.push(...next.value);
  return bytes;
}

/** Whether `work` was refused (threw anything). */
async function refused(work: () => Promise<unknown>): Promise<boolean> {
  try {
    await work();
    return false;
  } catch {
    return true;
  }
}

/**
 * The 10 MiB of the large-stream case, one 1 MiB chunk at a time.
 *
 * @yields each 1 MiB chunk of the pattern, in order.
 */
async function* largeChunks(): AsyncGenerator<Uint8Array> {
  for (let offset = 0; offset < LARGE; offset += CHUNK) {
    const chunk = new Uint8Array(CHUNK);
    for (let index = 0; index < CHUNK; index += 1) chunk[index] = patternAt(offset + index);
    yield chunk;
  }
}

/** Every case, in run order. */
export const FILE_SYSTEM_CONFORMANCE_CASES: readonly FileSystemConformanceCase[] = [
  {
    id: "fs.write-read",
    run: async (disk: FileSystem) => {
      const bytes = [0, 1, 2, 127, 128, 255];
      await disk.write("conformance/write-read/data.bin", new Uint8Array(bytes));
      await disk.write("conformance/write-read/text.txt", "héllo");
      return [
        ...same("bytes read", [...(await disk.read("conformance/write-read/data.bin"))], bytes),
        ...same(
          "bytes streamed",
          await drain(await disk.readStream("conformance/write-read/data.bin")),
          bytes,
        ),
        ...same(
          "text read as UTF-8",
          [...(await disk.read("conformance/write-read/text.txt"))],
          [...new TextEncoder().encode("héllo")],
        ),
        ...((await refused(() => disk.read("conformance/write-read/none.bin")))
          ? []
          : ["a read of a missing file did not fail"]),
        ...((await refused(() => disk.read("conformance/../escape.bin")))
          ? []
          : ["a key with a .. segment was accepted"]),
      ];
    },
  },
  {
    id: "fs.exists-delete",
    run: async (disk: FileSystem) => {
      const path = "conformance/exists-delete/file.txt";
      const before = await disk.exists(path);
      await disk.write(path, "x");
      const written = await disk.exists(path);
      const removed = await disk.delete(path);
      const after = await disk.exists(path);
      const again = await disk.delete(path);
      return [
        ...same("exists before the write", before, false),
        ...same("exists after the write", written, true),
        ...same("delete of a stored file", removed, true),
        ...same("exists after the delete", after, false),
        ...same("delete of a missing file", again, false),
      ];
    },
  },
  {
    id: "fs.stat",
    run: async (disk: FileSystem) => {
      const path = "conformance/stat/report.csv";
      await disk.write(path, new Uint8Array(42));
      const stat = await disk.stat(path);
      return [
        ...same("stat path", stat.path, path),
        ...same("stat size", stat.size, 42),
        ...(stat.lastModified instanceof Date && !Number.isNaN(stat.lastModified.getTime())
          ? []
          : [`stat lastModified: expected a time, got ${String(stat.lastModified)}`]),
        ...((await refused(() => disk.stat("conformance/stat/none.csv")))
          ? []
          : ["a stat of a missing file did not fail"]),
      ];
    },
  },
  {
    id: "fs.content-type",
    run: async (disk: FileSystem) => {
      const path = "conformance/content-type/report.csv";
      await disk.write(path, "a,b\n1,2\n", { contentType: "text/csv" });
      return same("stat contentType", (await disk.stat(path)).contentType, "text/csv");
    },
  },
  {
    id: "fs.list",
    run: async (disk: FileSystem) => {
      for (const path of ["b.txt", "a.txt", "deep/c.txt"])
        await disk.write(`conformance/list/inside/${path}`, "x");
      await disk.write("conformance/list/outside.txt", "x");
      await disk.write("conformance/list/insider.txt", "x");
      return same("keys under the folder", await disk.list("conformance/list/inside/"), [
        "conformance/list/inside/a.txt",
        "conformance/list/inside/b.txt",
        "conformance/list/inside/deep/c.txt",
      ]);
    },
  },
  {
    id: "fs.move",
    run: async (disk: FileSystem) => {
      await disk.write("conformance/move/from.txt", "moved");
      await disk.move("conformance/move/from.txt", "conformance/move/to.txt");
      return [
        ...same("old path after the move", await disk.exists("conformance/move/from.txt"), false),
        ...same(
          "bytes at the new path",
          [...(await disk.read("conformance/move/to.txt"))],
          [...new TextEncoder().encode("moved")],
        ),
        ...((await refused(() =>
          disk.move("conformance/move/none.txt", "conformance/move/elsewhere.txt"),
        ))
          ? []
          : ["a move of a missing file did not fail"]),
      ];
    },
  },
  {
    id: "fs.stream-large",
    run: async (disk: FileSystem) => {
      const path = "conformance/stream-large/archive.bin";
      await disk.writeStream(path, largeChunks(), { contentType: "application/octet-stream" });
      const mismatches = same(
        "stat size of the streamed file",
        (await disk.stat(path)).size,
        LARGE,
      );
      const reader = (await disk.readStream(path)).getReader();
      let position = 0;
      let wrong: number | undefined;
      for (let next = await reader.read(); !next.done; next = await reader.read()) {
        // every byte is checked as it streams past, so the suite never holds the file whole
        for (let index = 0; index < next.value.byteLength && wrong === undefined; index += 1)
          if (next.value[index] !== patternAt(position + index)) wrong = position + index;
        position += next.value.byteLength;
      }
      return [
        ...mismatches,
        ...same("bytes streamed back", position, LARGE),
        ...(wrong === undefined ? [] : [`byte ${wrong} of the streamed file differs`]),
      ];
    },
  },
];
