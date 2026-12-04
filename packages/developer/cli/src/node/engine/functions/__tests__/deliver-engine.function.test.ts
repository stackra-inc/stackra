/**
 * Stackra file contract:
 * Purpose: unit tests of `deliverEngine` against a local fixture server and small fake archives: a first run
 *          downloads, verifies, unpacks and records, and a second run uses the cache; a bad checksum deletes the file,
 *          names both hashes and runs nothing; a download cut off half way resumes with a `Range` request; two runs at
 *          once download once; an unreachable host with an empty cache says how to get the engine; an archive or an
 *          override of another version is refused naming both versions; an unknown platform and a version with no
 *          pinned checksum are refused before any request.
 * Boundary: test only. The server listens on 127.0.0.1 with a random port; the archives hold a `bin/encore` shell
 *           script that prints a version, so no real engine is downloaded or run. The cache lives in a temporary
 *           folder.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); amendment 2026-12-04 loop 1, step 5 (V6, R16) and step 8.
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
  writeFileSync,
} from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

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
};

let work: string;
let server: Server;
let host: string;
let archive: Buffer;
let requests: { range: string | undefined }[];
let behaviour: Behaviour;

/** A fake engine archive whose `bin/encore` prints `version` when asked. */
function fakeArchive(version: string): string {
  const tree = mkdtempSync(join(work, "tree-"));
  mkdirSync(join(tree, "bin"));
  writeFileSync(join(tree, "bin", "encore"), `#!/bin/sh\necho "encore version v${version}"\n`);
  chmodSync(join(tree, "bin", "encore"), 0o755);
  // Incompressible filler, so the archive is large enough to cut half way.
  writeFileSync(join(tree, "runtime.bin"), randomBytes(64 * 1024));
  const file = join(work, `encore-${version}-${Date.now()}.tar.gz`);
  execFileSync("tar", ["-czf", file, "-C", tree, "bin", "runtime.bin"]);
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
    const answer = (): void => {
      const from = range === undefined ? 0 : Number(/bytes=(\d+)-/.exec(range)?.[1] ?? 0);
      if (from >= archive.length) {
        response.writeHead(416).end();
        return;
      }
      const body = archive.subarray(from);
      response.writeHead(from > 0 ? 206 : 200, { "content-length": String(body.length) });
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
  await new Promise<void>((resolve) => {
    server.close(() => resolve());
  });
  rmSync(work, { recursive: true, force: true });
});

/** The rejection a promise ended with (undefined when it resolved), so a test can inspect the error. */
const rejection = (error: unknown): unknown => error;

/** The archive's real SHA-256. */
async function archiveSha(): Promise<string> {
  const file = join(work, "served.tar.gz");
  writeFileSync(file, archive);
  return sha256File(file);
}

describe("deliverEngine", () => {
  it("downloads, verifies, unpacks and records the engine, then reuses the cache", async () => {
    const run = options(await archiveSha());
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
    const actual = await archiveSha();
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
    const run = options(await archiveSha());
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
    const run = options(await archiveSha());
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
    const error = await deliverEngine(options(await archiveSha(), { fetch: offline })).then(
      () => undefined,
      rejection,
    );
    expect(error).toBeInstanceOf(EngineUnavailableError);
    expect((error as Error).message).toMatch(/not in the cache.*cannot be reached \(ENOTFOUND\)/);
    expect((error as Error).message).toContain("stackra engine fetch");
  });

  it("refuses an archive whose engine reports another version, naming both", async () => {
    archive = readFileSync(fakeArchive("1.58.8"));
    const error = await deliverEngine(options(await archiveSha())).then(() => undefined, rejection);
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
      deliverEngine(options(await archiveSha(), { platform: "win32", fetch: fetchSpy })),
    ).rejects.toThrow(/no build for win32 x64.*WSL2/);
    await expect(
      deliverEngine(options("pending: owner to supply", { fetch: fetchSpy })),
    ).rejects.toThrow(/no pinned checksum for engine 1\.58\.10 on linux_amd64/);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
