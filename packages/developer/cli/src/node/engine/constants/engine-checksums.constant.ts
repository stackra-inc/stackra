/**
 * Stackra file contract:
 * Purpose: `ENGINE_CHECKSUMS`, the SHA-256 of each official engine release archive, by version and target. The
 *          delivery refuses any archive whose hash is not the one written here, so this table, not the download
 *          host, decides what runs on a developer's machine.
 * Boundary: data only, pinned in source and reviewed like code. Never fill a row from a hash computed on a local
 *           download: a row comes from the vendor's own published checksums. A version with no row is refused before
 *           anything is downloaded (`EngineUnavailableError`).
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, ruling 6 and step 8; questionnaire E1, V5 (a pinned, verified
 *                     download into a per-user cache).
 */
import type { EngineTarget } from "#node/engine/types/engine-target.type";

/**
 * Version to target to lowercase hex SHA-256 of `encore-<version>-<target>.tar.gz`.
 *
 * Source of the 1.58.10 row: the vendor's GitHub organisation publishes these checksums in its Homebrew tap,
 * `encoredev/homebrew-tap`, file `Formula/encore.rb`, commit 1d82adff7dd901c58d6f4f5d6ea495da70050038 ("Release
 * Encore v1.58.10", 2026-11-23), the same values Homebrew checks every install against. The vendor's GitHub release
 * page for v1.58.10 carries only source archives, and its releases API returns a URL with no checksum, so the tap is
 * the only vendor-published checksum source found. Read on 2026-12-04 three times (the tap at `main`, the tap at that
 * commit, and a local clone of the tap); all three agree.
 */
export const ENGINE_CHECKSUMS: Readonly<Record<string, Readonly<Record<EngineTarget, string>>>> = {
  "1.58.10": {
    darwin_arm64: "ff6d273f7949a64c428bcec79992b0b88ee04ba79a9c4ba31a34411d1681adc1",
    darwin_amd64: "0725a5db577be4e2b74402853717cea05e25f6ae5538a854aeaf0c074b4f5418",
    linux_arm64: "ec5c2e7d492ecb0dd2c9d99edcd4e9530c1e2964137319cfb573b4425f4c147a",
    linux_amd64: "1c57b1fd01d7e534a8dfbae3919657062ff263a8dfd2fab8c18388d2e3d51b2d",
  },
};
