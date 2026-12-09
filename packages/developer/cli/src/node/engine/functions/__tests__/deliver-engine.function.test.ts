/**
 * Stackra file contract:
 * Purpose: unit tests of `deliverEngine` against a local fixture server and small fake archives: a first run
 *          downloads, verifies, unpacks and records, and a second run uses the cache; a bad checksum deletes the file,
 *          names both hashes and runs nothing; a download cut off half way resumes with a `Range` request; two runs at
 *          once download once; an unreachable host with an empty cache says how to get the engine; an archive or an
 *          override of another version is refused naming both versions; an unknown platform, a version with no
 *          pinned checksum and a plain-http mirror off this machine are refused before any request. Hardening (review
 *          findings M2, M3, L2 to L5): a stalled download stops, an endless one stops and is deleted, a 206 that does
 *          not continue the file starts over, a shared-writable cache folder is refused, a binary changed after
 *          delivery is not run but delivered again, an archive with a link out of its folder is refused, and an engine
 *          that does not start says so. A host that never answers is given up on after the configured `timeout`.
 * Boundary: test only. The server listens on 127.0.0.1 with a random port; the archives hold a `bin/encore` shell
 *           script that prints a version, so no real engine is downloaded or run. The cache lives in a temporary
 *           folder.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3270; ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { Duration } from "@stackra/contracts";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { ENGINE_CACHE_FILES } from "#node/engine/constants/engine-cache-files.constant";
import { EngineChecksumError } from "#node/engine/errors/engine-checksum.error";
import { EngineUnavailableError } from "#node/engine/errors/engine-unavailable.error";
import { EngineVersionMismatchError } from "#node/engine/errors/engine-version-mismatch.error";
import { deliverEngine } from "#node/engine/functions/deliver-engine.function";
import { sha256File } from "#node/engine/functions/sha256-file.function";
import type { EngineOptions } from "#node/engine/types/engine-options.type";

/** The pinned version these tests deliver. */
const VERSION = "1.58.10";

/** What the fixture server does with each request. */
type Behaviour = {
  /** Stop the first response after this many bytes (a dropped connection). */
  cutFirstAfter?: number;
  /** Wait this long before answering (to overlap two runs). */
  delayMs?: number;
  /** Send this many bytes, then nothing more, keeping the connection open (a stalled download). */
  stallAfter?: number;
  /** Answer a range request with a 206 that starts at 0, not where the file ends. */
  wrongRangeStart?: boolean;
  /** Send bytes for ever (a bad mirror). */
  endless?: boolean;
  /** Accept the request and never answer, not even the headers (a hung host). */
  hang?: boolean;
};

let work: string;
let server: Server;
let host: string;
let archive: Buffer;
let requests: { range: string | undefined }[];
let behaviour: Behaviour;

/** A fake engine archive whose `bin/encore` prints `version` when asked (or, with `script`, does that). */
function fakeArchive(version: string, extra?: (tree: string) => void, script?: string): string {
  const tree = mkdtempSync(join(work, "tree-"));
  mkdirSync(join(tree, "bin"));
  writeFileSync(
    join(tree, "bin", "encore"),
    script ?? `#!/bin/sh\necho "encore version v${version}"\n`,
  );
  chmodSync(join(tree, "bin", "encore"), 0o755);
  // Incompressible filler, so the archive is large enough to cut half way.
  writeFileSync(join(tree, "runtime.bin"), randomBytes(64 * 1024));
  extra?.(tree);
  const file = join(work, `encore-${version}-${randomBytes(4).toString("hex")}.tar.gz`);
  execFileSync("tar", ["-czf", file, "-C", tree, "."]);
  return file;
}

/** The options of one run: the temporary cache, the fixture host, a Linux x64 target and the given checksum. */
function options(sha256: string, extra: Partial<EngineOptions> = {}): EngineOptions {
  return {
    env: { STACKRA_ENGINE_CACHE: join(work, "cache"), STACKRA_ENGINE_HOST: host },
    home: work,
    platform: "linux",
    arch: "x64",
    version: VERSION,
    checksums: { [VERSION]: { linux_amd64: sha256 } },
    log: () => {},
    lock: { pollMs: 20 },
    ...extra,
  };
}

/** Serves `archive` at the expected file name, with `Range` support. */
async function serve(): Promise<void> {
  server = createServer((request, response) => {
    const range = request.headers.range;
    requests.push({ range });
    if (request.url !== `/encore-${VERSION}-linux_amd64.tar.gz`) {
      response.writeHead(404).end();
      return;
    }
    // A hung host: the connection stays open and nothing is written.
    if (behaviour.hang === true) return;
    const answer = (): void => {
      if (behaviour.endless === true) {
        response.writeHead(200);
        const chunk = Buffer.alloc(64 * 1024, 1);
        const pump = (): void => {
          while (response.write(chunk));
          response.once("drain", pump);
        };
        response.on("close", () => response.removeAllListeners("drain"));
        pump();
        return;
      }
      const asked = range === undefined ? 0 : Number(/bytes=(\d+)-/.exec(range)?.[1] ?? 0);
      if (asked >= archive.length) {
        response.writeHead(416).end();
        return;
      }
      // A misbehaving mirror answers a range request from the start, but still says 206.
      const from = behaviour.wrongRangeStart === true && asked > 0 ? 0 : asked;
      const body = archive.subarray(from);
      response.writeHead(asked > 0 ? 206 : 200, {
        "content-length": String(body.length),
        ...(asked > 0
          ? { "content-range": `bytes ${from}-${archive.length - 1}/${archive.length}` }
          : {}),
      });
      if (behaviour.stallAfter !== undefined && requests.length === 1) {
        response.write(body.subarray(0, behaviour.stallAfter));
        return; // and never another byte
      }
      const cut = requests.length === 1 ? behaviour.cutFirstAfter : undefined;
      if (cut === undefined) {
        response.end(body);
        return;
      }
      // Send part of the body, then drop the connection, as a failing network does. The pause lets the client read
      // the bytes first; a drop at once can race them, so the download would keep nothing to resume.
      response.write(body.subarray(0, cut), () => setTimeout(() => response.destroy(), 200));
    };
    if (behaviour.delayMs === undefined) answer();
    else setTimeout(answer, behaviour.delayMs);
  });
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
  host = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

beforeEach(async () => {
  work = mkdtempSync(join(tmpdir(), "stackra-engine-"));
  requests = [];
  behaviour = {};
  archive = readFileSync(fakeArchive(VERSION));
  await serve();
});

afterEach(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve) => {
    server.close(() => resolve());
  });
  rmSync(work, { recursive: true, force: true });
});

/** The rejection a promise ended with (undefined when it resolved), so a test can inspect the error. */
const rejection = (error: unknown): unknown => error;

/** The archive's real SHA-256. */
function archiveSha(): string {
  const file = join(work, "served.tar.gz");
  writeFileSync(file, archive);
  return sha256File(file);
}

describe("deliverEngine", () => {
  it("downloads, verifies, unpacks and records the engine, then reuses the cache", async () => {
    const run = options(archiveSha());
    const first = await deliverEngine(run);
    const dir = join(work, "cache", VERSION);
    expect(first).toEqual({
      binary: join(dir, ENGINE_CACHE_FILES.binary),
      version: VERSION,
      source: "download",
    });
    expect(JSON.parse(readFileSync(join(dir, ENGINE_CACHE_FILES.record), "utf8"))).toMatchObject({
      version: VERSION,
      target: "linux_amd64",
    });
    // The download is gone once the engine is in place.
    expect(existsSync(join(dir, ENGINE_CACHE_FILES.partial))).toBe(false);

    const second = await deliverEngine(run);
    expect(second.source).toBe("cache");
    expect(requests).toHaveLength(1);
  });

  it("deletes an archive that fails its checksum, names both hashes and runs nothing", async () => {
    const pinned = "0".repeat(64);
    const probe = vi.fn(async () => VERSION);
    const error = await deliverEngine(options(pinned, { probe })).then(() => undefined, rejection);
    expect(error).toBeInstanceOf(EngineChecksumError);
    const actual = archiveSha();
    expect((error as Error).message).toContain(pinned);
    expect((error as Error).message).toContain(actual);
    const dir = join(work, "cache", VERSION);
    expect(existsSync(join(dir, ENGINE_CACHE_FILES.partial))).toBe(false);
    expect(existsSync(join(dir, ENGINE_CACHE_FILES.engine))).toBe(false);
    expect(existsSync(join(dir, ENGINE_CACHE_FILES.record))).toBe(false);
    expect(probe).not.toHaveBeenCalled();
  });

  it("resumes a download that stopped half way with a Range request", async () => {
    behaviour.cutFirstAfter = Math.floor(archive.length / 2);
    const run = options(archiveSha());
    await expect(deliverEngine(run)).rejects.toThrow(
      /stopped after \d+ bytes.*run the command again/,
    );
    const partial = join(work, "cache", VERSION, ENGINE_CACHE_FILES.partial);
    const kept = statSync(partial).size;
    expect(kept).toBeGreaterThan(0);

    const delivery = await deliverEngine(run);
    expect(delivery.source).toBe("download");
    expect(requests.at(-1)?.range).toBe(`bytes=${kept}-`);
  });

  it("downloads once when two runs deliver at the same time", async () => {
    behaviour.delayMs = 150;
    const run = options(archiveSha());
    const [a, b] = await Promise.all([deliverEngine(run), deliverEngine(run)]);
    expect(a.binary).toBe(b.binary);
    expect([a.source, b.source].sort()).toEqual(["cache", "download"]);
    expect(requests).toHaveLength(1);
    expect(existsSync(`${join(work, "cache", VERSION)}${ENGINE_CACHE_FILES.lockSuffix}`)).toBe(
      false,
    );
  });

  it("says how to get the engine when the cache is empty and the host cannot be reached", async () => {
    const offline = vi.fn(async () => {
      throw Object.assign(new TypeError("fetch failed"), { cause: { code: "ENOTFOUND" } });
    });
    const error = await deliverEngine(options(archiveSha(), { fetch: offline })).then(
      () => undefined,
      rejection,
    );
    expect(error).toBeInstanceOf(EngineUnavailableError);
    expect((error as Error).message).toMatch(/not in the cache.*cannot be reached \(ENOTFOUND\)/);
    expect((error as Error).message).toContain("stackra engine fetch");
  });

  it("refuses an archive whose engine reports another version, naming both", async () => {
    archive = readFileSync(fakeArchive("1.58.8"));
    const error = await deliverEngine(options(archiveSha())).then(() => undefined, rejection);
    expect(error).toBeInstanceOf(EngineVersionMismatchError);
    expect((error as Error).message).toMatch(/1\.58\.10.*1\.58\.8/);
    expect(existsSync(join(work, "cache", VERSION, ENGINE_CACHE_FILES.record))).toBe(false);
  });

  it("uses STACKRA_ENGINE_BINARY loudly, and refuses it at another version", async () => {
    const tree = mkdtempSync(join(work, "override-"));
    const binary = join(tree, "encore");
    const write = (version: string): void => {
      writeFileSync(binary, `#!/bin/sh\necho "encore version v${version}"\n`);
      chmodSync(binary, 0o755);
    };
    const lines: string[] = [];
    const run = (): Promise<unknown> =>
      deliverEngine(
        options("0".repeat(64), {
          env: { STACKRA_ENGINE_BINARY: binary },
          log: (line) => lines.push(line),
        }),
      );

    write("1.58.9");
    const error = await run().then(() => undefined, rejection);
    expect(error).toBeInstanceOf(EngineVersionMismatchError);
    expect((error as Error).message).toMatch(/1\.58\.10.*1\.58\.9/);

    write(VERSION);
    expect(await run()).toEqual({ binary, version: VERSION, source: "override" });
    expect(lines.join("\n")).toMatch(/WARNING: STACKRA_ENGINE_BINARY is set/);
    expect(requests).toHaveLength(0);
  });

  it("refuses an unknown platform and a version with no pinned checksum before any request", async () => {
    const fetchSpy = vi.fn();
    await expect(
      deliverEngine(options(archiveSha(), { platform: "win32", fetch: fetchSpy })),
    ).rejects.toThrow(/no build for win32 x64.*WSL2/);
    await expect(
      deliverEngine(options("pending: owner to supply", { fetch: fetchSpy })),
    ).rejects.toThrow(/no pinned checksum for engine 1\.58\.10 on linux_amd64/);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("refuses a plain-http mirror that is not on this machine", async () => {
    const fetchSpy = vi.fn();
    await expect(
      deliverEngine(
        options(archiveSha(), {
          env: {
            STACKRA_ENGINE_CACHE: join(work, "cache"),
            STACKRA_ENGINE_HOST: "http://mirror.example",
          },
          fetch: fetchSpy,
        }),
      ),
    ).rejects.toThrow(/must be an https:\/\/ address/);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("gives up on a host that never answers, after the configured timeout", async () => {
    behaviour.hang = true;
    // 0.2 s for the response headers, not the 60 s default; a GET is tried twice, so two requests arrive.
    const run = options(archiveSha(), { timeout: Duration.seconds(0.2) });
    await expect(deliverEngine(run)).rejects.toThrow(/cannot be reached/);
    expect(requests).toHaveLength(2);
  });

  it("stops a stalled download and resumes it on the next run", async () => {
    behaviour.stallAfter = 1000;
    const run = options(archiveSha(), { download: { idleMs: 300 } });
    await expect(deliverEngine(run)).rejects.toThrow(/stalled \(no data for 0 s\)/);
    expect((await deliverEngine(run)).source).toBe("download");
    expect(requests.at(-1)?.range).toMatch(/^bytes=\d+-$/);
  });

  it("stops and deletes a download that grows past the size limit", async () => {
    behaviour.endless = true;
    const run = options(archiveSha(), { download: { maxBytes: 256 * 1024 } });
    await expect(deliverEngine(run)).rejects.toThrow(/sent more than 262144 bytes/);
    expect(existsSync(join(work, "cache", VERSION, ENGINE_CACHE_FILES.partial))).toBe(false);
  });

  it("starts over when a 206 answer does not continue the bytes already held", async () => {
    behaviour.wrongRangeStart = true;
    mkdirSync(join(work, "cache", VERSION), { recursive: true, mode: 0o700 });
    writeFileSync(
      join(work, "cache", VERSION, ENGINE_CACHE_FILES.partial),
      archive.subarray(0, 100),
    );
    expect((await deliverEngine(options(archiveSha()))).source).toBe("download");
    expect(requests.map((request) => request.range)).toEqual(["bytes=100-", undefined]);
  });

  it("refuses a cache folder other users can write", async () => {
    mkdirSync(join(work, "cache"), { mode: 0o700 });
    chmodSync(join(work, "cache"), 0o777);
    await expect(deliverEngine(options(archiveSha()))).rejects.toThrow(
      /cache folder .*cache is writable by other users/,
    );
    expect(requests).toHaveLength(0);
  });

  it("never runs a cached binary that changed after delivery, and delivers it again", async () => {
    const run = options(archiveSha());
    const { binary } = await deliverEngine(run);
    writeFileSync(binary, '#!/bin/sh\necho "encore version v1.58.10"\n# changed\n');
    const again = await deliverEngine(run);
    expect(again.source).toBe("download");
    expect(readFileSync(again.binary, "utf8")).not.toContain("changed");
  });

  it("refuses an archive holding a link that leaves its folder", async () => {
    archive = readFileSync(
      fakeArchive(VERSION, (tree) => symlinkSync(tmpdir(), join(tree, "outside"))),
    );
    await expect(deliverEngine(options(archiveSha()))).rejects.toThrow(
      /link that leaves its folder/,
    );
    expect(existsSync(join(work, "cache", VERSION, ENGINE_CACHE_FILES.record))).toBe(false);
  });

  it("says the engine does not start, rather than naming a version, when it cannot run", async () => {
    archive = readFileSync(fakeArchive(VERSION, undefined, "#!/bin/sh\nexit 1\n"));
    await expect(deliverEngine(options(archiveSha()))).rejects.toThrow(
      /engine 1\.58\.10 does not start on this machine/,
    );
  });
});
