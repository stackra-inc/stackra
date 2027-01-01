/**
 * Stackra file contract:
 * Purpose: unit tests of `readSettings`: a full environment reads into the token table, the legacy token and numbers;
 *          no token at all, a malformed or ambiguous token table, a legacy token without a namespace or a zoned
 *          cutover, or a missing, zero, negative or non-integer number setting gives `undefined` (fail closed).
 * Boundary: pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0026 (amendment 2026-12-09: scoped tokens).
 */
import { readSettings } from "#src/cache/read-settings";
import type { TurboCacheEnv } from "#src/interfaces";

import { memoryBucket } from "./fixtures/memory-bucket.fixture";

const HASH_A = "a".repeat(64);
const HASH_B = "b".repeat(64);
const ENTRY = { name: "trusted-ci", sha256: HASH_A, role: "readwrite", namespace: "trusted" };

const env: TurboCacheEnv = {
  BUCKET: memoryBucket(),
  TURBO_CACHE_TOKENS: JSON.stringify([ENTRY]),
  TURBO_CACHE_TOKEN: "t",
  TURBO_CACHE_LEGACY_NAMESPACE: "pr",
  TURBO_CACHE_LEGACY_WRITES_UNTIL: "2026-12-23T00:00:00Z",
  TURBO_CACHE_MAX_ARTIFACT_BYTES: "1024",
  TURBO_CACHE_KEY_PREFIX: "v8/",
  TURBO_CACHE_TTL_SECONDS: "604800",
  TURBO_CACHE_MAX_QUERY_HASHES: "100",
};

describe("readSettings", () => {
  it("reads every setting", () => {
    expect(readSettings(env)).toEqual({
      tokens: [ENTRY],
      legacy: { token: "t", namespace: "pr", writesUntil: Date.parse("2026-12-23T00:00:00Z") },
      maxArtifactBytes: 1024,
      keyPrefix: "v8/",
      ttlSeconds: 604_800,
      maxQueryHashes: 100,
    });
  });

  it("accepts an empty key prefix", () => {
    expect(readSettings({ ...env, TURBO_CACHE_KEY_PREFIX: "" })?.keyPrefix).toBe("");
  });

  it("reads without the legacy token once it is removed", () => {
    const settings = readSettings({ ...env, TURBO_CACHE_TOKEN: undefined });
    expect(settings?.legacy).toBeUndefined();
    expect(settings?.tokens).toEqual([ENTRY]);
  });

  it("reads the legacy token alone with an empty or absent table", () => {
    expect(readSettings({ ...env, TURBO_CACHE_TOKENS: "[]" })?.tokens).toEqual([]);
    expect(readSettings({ ...env, TURBO_CACHE_TOKENS: undefined })?.legacy?.namespace).toBe("pr");
  });

  it.each([
    ["no token at all", { TURBO_CACHE_TOKENS: "[]", TURBO_CACHE_TOKEN: "" }],
    ["a table that is not JSON", { TURBO_CACHE_TOKENS: "nope" }],
    ["a table that is not an array", { TURBO_CACHE_TOKENS: JSON.stringify(ENTRY) }],
    [
      "an upper-case hash",
      { TURBO_CACHE_TOKENS: JSON.stringify([{ ...ENTRY, sha256: "A".repeat(64) }]) },
    ],
    [
      "a short hash",
      { TURBO_CACHE_TOKENS: JSON.stringify([{ ...ENTRY, sha256: "a".repeat(63) }]) },
    ],
    [
      "the empty string's hash",
      {
        TURBO_CACHE_TOKENS: JSON.stringify([
          { ...ENTRY, sha256: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855" },
        ]),
      },
    ],
    ["an unknown role", { TURBO_CACHE_TOKENS: JSON.stringify([{ ...ENTRY, role: "admin" }]) }],
    [
      "an unsafe namespace",
      { TURBO_CACHE_TOKENS: JSON.stringify([{ ...ENTRY, namespace: "../x" }]) },
    ],
    [
      "a missing namespace",
      { TURBO_CACHE_TOKENS: JSON.stringify([{ ...ENTRY, namespace: undefined }]) },
    ],
    ["an extra field", { TURBO_CACHE_TOKENS: JSON.stringify([{ ...ENTRY, token: "clear" }]) }],
    [
      "one hash twice",
      { TURBO_CACHE_TOKENS: JSON.stringify([ENTRY, { ...ENTRY, name: "other", role: "read" }]) },
    ],
    [
      "one name twice",
      { TURBO_CACHE_TOKENS: JSON.stringify([ENTRY, { ...ENTRY, sha256: HASH_B }]) },
    ],
    ["a legacy token without a namespace", { TURBO_CACHE_LEGACY_NAMESPACE: undefined }],
    ["a legacy token with an unsafe namespace", { TURBO_CACHE_LEGACY_NAMESPACE: "a/b" }],
    ["a legacy token without a cutover", { TURBO_CACHE_LEGACY_WRITES_UNTIL: undefined }],
    ["a cutover without a zone", { TURBO_CACHE_LEGACY_WRITES_UNTIL: "2026-12-23T00:00:00" }],
    ["a cutover that is not a date", { TURBO_CACHE_LEGACY_WRITES_UNTIL: "2026-13-45T00:00:00Z" }],
    ["no key prefix", { TURBO_CACHE_KEY_PREFIX: undefined }],
    ["no size limit", { TURBO_CACHE_MAX_ARTIFACT_BYTES: undefined }],
    ["a zero size limit", { TURBO_CACHE_MAX_ARTIFACT_BYTES: "0" }],
    ["a negative size limit", { TURBO_CACHE_MAX_ARTIFACT_BYTES: "-5" }],
    ["a TTL with a unit", { TURBO_CACHE_TTL_SECONDS: "7d" }],
    ["a fractional TTL", { TURBO_CACHE_TTL_SECONDS: "1.5" }],
    ["an unsafe hash limit", { TURBO_CACHE_MAX_QUERY_HASHES: "99999999999999999999" }],
  ])("fails closed with %s", (_label, change) => {
    expect(readSettings({ ...env, ...change } as TurboCacheEnv)).toBeUndefined();
  });
});
