/**
 * Stackra file contract:
 * Purpose: unit tests of `enginePlace` and the pure parts it is built from (`engineTarget`, `engineCacheDir`,
 *          `engineArchiveUrl`) and of the pinned tables: the four platform builds and WSL2 as Linux, no guess for an
 *          unknown platform, the plan's cache path and its overrides, the vendor's file name, a mirror host, exactly
 *          one pinned version (1.58.10) with a well-formed checksum for every build.
 * Boundary: test only; pure, nothing is read or written.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); amendment 2026-12-04 loop 1, ruling 6, step 5 (R16) and step 8.
 */
import { describe, expect, it } from "@stackra/testing";

import { ENGINE_CHECKSUMS } from "#node/engine/constants/engine-checksums.constant";
import { ENGINE_VERSION } from "#node/engine/constants/engine-version.constant";
import { engineArchiveUrl } from "#node/engine/functions/engine-archive-url.function";
import { engineCacheDir } from "#node/engine/functions/engine-cache-dir.function";
import { enginePlace } from "#node/engine/functions/engine-place.function";
import { engineTarget } from "#node/engine/functions/engine-target.function";

/** The places for a Linux x64 machine with home `/h` and the given environment. */
const place = (env: Record<string, string>) =>
  enginePlace({ env, home: "/h", platform: "linux", arch: "x64" });

describe("the engine pin", () => {
  it("is exactly 1.58.10, with a SHA-256 for each of the four builds", () => {
    expect(ENGINE_VERSION).toBe("1.58.10");
    expect(Object.keys(ENGINE_CHECKSUMS)).toEqual([ENGINE_VERSION]);
    const row = ENGINE_CHECKSUMS[ENGINE_VERSION] ?? {};
    expect(Object.keys(row).sort()).toEqual([
      "darwin_amd64",
      "darwin_arm64",
      "linux_amd64",
      "linux_arm64",
    ]);
    for (const sha of Object.values(row)) expect(sha).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("engineTarget", () => {
  it("names the vendor's builds and guesses nothing else", () => {
    expect(engineTarget("darwin", "arm64")).toBe("darwin_arm64");
    expect(engineTarget("darwin", "x64")).toBe("darwin_amd64");
    expect(engineTarget("linux", "arm64")).toBe("linux_arm64");
    expect(engineTarget("linux", "x64")).toBe("linux_amd64");
    expect(engineTarget("win32", "x64")).toBeUndefined();
    expect(engineTarget("linux", "ia32")).toBeUndefined();
  });
});

describe("engineCacheDir", () => {
  it("uses ~/.cache/stackra/engine/<version>, XDG_CACHE_HOME, or STACKRA_ENGINE_CACHE", () => {
    expect(engineCacheDir({}, "/home/ana", "1.58.10")).toBe(
      "/home/ana/.cache/stackra/engine/1.58.10",
    );
    expect(engineCacheDir({ XDG_CACHE_HOME: "/xdg" }, "/home/ana", "1.58.10")).toBe(
      "/xdg/stackra/engine/1.58.10",
    );
    // A relative XDG_CACHE_HOME is invalid by the XDG rules and ignored.
    expect(engineCacheDir({ XDG_CACHE_HOME: "rel" }, "/home/ana", "1.58.10")).toBe(
      "/home/ana/.cache/stackra/engine/1.58.10",
    );
    expect(engineCacheDir({ STACKRA_ENGINE_CACHE: "/ci/engine" }, "/home/ana", "1.58.10")).toBe(
      "/ci/engine/1.58.10",
    );
  });
});

describe("engineArchiveUrl and enginePlace", () => {
  it("builds the vendor's file name on its host or a mirror", () => {
    expect(engineArchiveUrl("https://mirror.test/", "1.58.10", "linux_arm64")).toBe(
      "https://mirror.test/encore-1.58.10-linux_arm64.tar.gz",
    );
    expect(enginePlace({ env: {}, home: "/h", platform: "darwin", arch: "arm64" })).toEqual({
      version: "1.58.10",
      target: "darwin_arm64",
      dir: "/h/.cache/stackra/engine/1.58.10",
      base: "/h/.cache",
      defaultBase: true,
      url: "https://d2f391esomvqpi.cloudfront.net/encore-1.58.10-darwin_arm64.tar.gz",
      sha256: "ff6d273f7949a64c428bcec79992b0b88ee04ba79a9c4ba31a34411d1681adc1",
    });
    expect(
      enginePlace({
        env: { STACKRA_ENGINE_HOST: "https://mirror.test" },
        home: "/h",
        platform: "linux",
        arch: "x64",
      }).url,
    ).toBe("https://mirror.test/encore-1.58.10-linux_amd64.tar.gz");
  });

  it("refuses a plain-http mirror off this machine and a relative cache folder", () => {
    expect(() => place({ STACKRA_ENGINE_HOST: "http://mirror.test" })).toThrow(/https:\/\//);
    expect(place({ STACKRA_ENGINE_HOST: "http://127.0.0.1:8080" }).url).toBe(
      "http://127.0.0.1:8080/encore-1.58.10-linux_amd64.tar.gz",
    );
    expect(() => place({ STACKRA_ENGINE_CACHE: "cache" })).toThrow(/absolute path/);
    expect(place({ STACKRA_ENGINE_CACHE: "/ci/engine" })).toMatchObject({
      dir: "/ci/engine/1.58.10",
      base: "/ci/engine",
      defaultBase: false,
    });
  });
});
