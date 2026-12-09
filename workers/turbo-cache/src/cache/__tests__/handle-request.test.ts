/**
 * Stackra file contract:
 * Purpose: unit tests of `handleTurboCacheRequest`: fail closed without any token, bearer auth against the hashed
 *          token table and the legacy token, status and events, PUT/GET/HEAD round trip with the signature tag, the
 *          namespace taken from the token and never from `teamId` / `slug` (STA-3969), a `read` token's upload refused
 *          with 403, no overwrite (409, and an expired artifact replaced), the legacy token writing its own namespace
 *          only before the cutover, the TTL miss, the size and length limits, hash validation, the artifacts query and
 *          method refusals.
 * Boundary: runs the handler in Node against the in-memory bucket stand-in; no R2, no workerd.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0026 (amendment 2026-12-09); the Turborepo remote-cache API (v8).
 */
import { createHash } from "node:crypto";

import { handleTurboCacheRequest } from "#src/cache/handle-request";
import type { TurboCacheEnv } from "#src/interfaces";

import { memoryBucket, type MemoryBucket } from "./fixtures/memory-bucket.fixture";

const BASE = "https://cache.example.test";

/** SHA-256 of a test token, as the owner writes it into TURBO_CACHE_TOKENS. */
const sha256 = (token: string): string => createHash("sha256").update(token).digest("hex");

/** Test tokens; never real values. */
const TRUSTED = "trusted-token";
const READER = "reader-token";
const PR = "pr-token";
const LEGACY = "s3cret";

const bearer = (token: string) => ({ authorization: `Bearer ${token}` });

let bucket: MemoryBucket;
let env: TurboCacheEnv;

beforeEach(() => {
  bucket = memoryBucket();
  env = {
    BUCKET: bucket,
    TURBO_CACHE_TOKENS: JSON.stringify([
      { name: "trusted-ci", sha256: sha256(TRUSTED), role: "readwrite", namespace: "trusted" },
      { name: "trusted-reader", sha256: sha256(READER), role: "read", namespace: "trusted" },
      { name: "pr-ci", sha256: sha256(PR), role: "readwrite", namespace: "pr" },
    ]),
    TURBO_CACHE_TOKEN: LEGACY,
    TURBO_CACHE_LEGACY_NAMESPACE: "pr",
    TURBO_CACHE_LEGACY_WRITES_UNTIL: "2999-01-01T00:00:00Z",
    TURBO_CACHE_MAX_ARTIFACT_BYTES: "16",
    TURBO_CACHE_KEY_PREFIX: "v8/",
    TURBO_CACHE_TTL_SECONDS: "60",
    TURBO_CACHE_MAX_QUERY_HASHES: "2",
  };
});

const call = (path: string, init: RequestInit = {}, token = TRUSTED): Promise<Response> =>
  handleTurboCacheRequest(
    new Request(`${BASE}${path}`, { ...init, headers: { ...bearer(token), ...init.headers } }),
    env,
  );

const put = (path: string, text: string, token = TRUSTED, headers: Record<string, string> = {}) =>
  call(
    path,
    {
      method: "PUT",
      body: text,
      headers: { "content-length": String(new TextEncoder().encode(text).byteLength), ...headers },
    },
    token,
  );

describe("handleTurboCacheRequest", () => {
  it("fails closed with 503 when no token is configured", async () => {
    env = { ...env, TURBO_CACHE_TOKENS: "[]", TURBO_CACHE_TOKEN: undefined };
    const response = await call("/v8/artifacts/status");
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ error: { code: "cache_misconfigured" } });
  });

  it("fails closed with 503 when the token table is malformed", async () => {
    env = { ...env, TURBO_CACHE_TOKENS: '[{"name":"x","sha256":"nothex","role":"readwrite"}]' };
    expect((await call("/v8/artifacts/status")).status).toBe(503);
  });

  it.each([
    {},
    { authorization: "Bearer wrong" },
    { authorization: TRUSTED },
    { authorization: "Bearer " },
  ])("refuses %j with 401", async (headers) => {
    const response = await handleTurboCacheRequest(
      new Request(`${BASE}/v8/artifacts/abc?teamId=team_1`, { headers }),
      env,
    );
    expect(response.status).toBe(401);
  });

  it("refuses the hash itself as a bearer", async () => {
    expect((await call("/v8/artifacts/status", {}, sha256(TRUSTED))).status).toBe(401);
  });

  it("answers 404 outside /v8/artifacts", async () => {
    expect((await call("/v2/user")).status).toBe(404);
    expect((await call("/v8/artifactsabc")).status).toBe(404);
  });

  it("reports the cache enabled to every token, a read-only one too", async () => {
    for (const token of [TRUSTED, READER, PR, LEGACY]) {
      const response = await call("/v8/artifacts/status", {}, token);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ status: "enabled" });
    }
  });

  it("accepts and drops usage events", async () => {
    const response = await call("/v8/artifacts/events?teamId=team_1", {
      method: "POST",
      body: JSON.stringify([{ hash: "abc", event: "HIT", source: "REMOTE" }]),
    });
    expect(response.status).toBe(200);
    expect(bucket.keys()).toEqual([]);
  });

  it("stores an artifact under the token's namespace and returns it with its tag", async () => {
    const stored = await put("/v8/artifacts/abc123?teamId=team_1", "artifact", TRUSTED, {
      "x-artifact-tag": "sig",
      "x-artifact-duration": "420",
    });
    expect(stored.status).toBe(202);
    expect(await stored.json()).toEqual({ urls: ["trusted/abc123"] });
    expect(bucket.keys()).toEqual(["v8/trusted/abc123"]);

    const head = await call("/v8/artifacts/abc123?teamId=team_1", { method: "HEAD" });
    expect(head.status).toBe(200);
    expect(head.headers.get("x-artifact-tag")).toBe("sig");

    const got = await call("/v8/artifacts/abc123?teamId=team_1");
    expect(got.status).toBe(200);
    expect(got.headers.get("x-artifact-tag")).toBe("sig");
    expect(got.headers.get("content-type")).toBe("application/octet-stream");
    expect(await got.text()).toBe("artifact");
  });

  describe("the namespace comes from the token, never from the query", () => {
    it.each([
      "/v8/artifacts/abc",
      "/v8/artifacts/abc?teamId=trusted",
      "/v8/artifacts/abc?slug=trusted",
      "/v8/artifacts/abc?teamId=../trusted",
    ])("a pull-request token's upload to %s lands in pr", async (path) => {
      expect((await put(path, "evil", PR)).status).toBe(202);
      expect(bucket.keys()).toEqual(["v8/pr/abc"]);
    });

    it("a pull-request token cannot read what a trusted token wrote, whatever team it names", async () => {
      await put("/v8/artifacts/abc", "good", TRUSTED);
      expect((await call("/v8/artifacts/abc?teamId=trusted", {}, PR)).status).toBe(404);
      expect((await call("/v8/artifacts/abc?slug=trusted", { method: "HEAD" }, PR)).status).toBe(
        404,
      );
    });

    it("a trusted token never reads what a pull-request token wrote, whatever team it names", async () => {
      await put("/v8/artifacts/abc", "evil", PR);
      expect((await call("/v8/artifacts/abc?teamId=pr")).status).toBe(404);
      const query = await call("/v8/artifacts?slug=pr", {
        method: "POST",
        body: JSON.stringify({ hashes: ["abc"] }),
      });
      expect(await query.json()).toEqual({ abc: { error: { message: "Artifact not found" } } });
    });
  });

  it("refuses a read-only token's upload with 403 and stores nothing", async () => {
    const response = await put("/v8/artifacts/abc?teamId=trusted", "x", READER);
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ error: { code: "forbidden" } });
    expect(bucket.keys()).toEqual([]);
  });

  it("lets a read-only token read its namespace", async () => {
    await put("/v8/artifacts/abc", "good", TRUSTED);
    const got = await call("/v8/artifacts/abc", {}, READER);
    expect(got.status).toBe(200);
    expect(await got.text()).toBe("good");
  });

  it("never overwrites a fresh artifact: the second upload gets 409 and the first stays", async () => {
    expect(
      (await put("/v8/artifacts/abc", "first", TRUSTED, { "x-artifact-tag": "a" })).status,
    ).toBe(202);
    const second = await put("/v8/artifacts/abc", "second", TRUSTED, { "x-artifact-tag": "b" });
    expect(second.status).toBe(409);
    expect(await second.json()).toMatchObject({ error: { code: "conflict" } });
    expect(bucket.text("v8/trusted/abc")).toBe("first");
  });

  it("answers 409 when another upload lands between the check and the write", async () => {
    const realPut = bucket.put;
    bucket.put = async (key, value, options) => {
      bucket.seed(key, "racer");
      return realPut(key, value, options);
    };
    expect((await put("/v8/artifacts/abc", "late")).status).toBe(409);
    expect(bucket.text("v8/trusted/abc")).toBe("racer");
  });

  it("replaces an expired artifact the lifecycle rule has not deleted yet", async () => {
    bucket.seed("v8/trusted/old", "stale", { uploaded: new Date(Date.now() - 61_000) });
    expect((await put("/v8/artifacts/old", "new")).status).toBe(202);
    expect(bucket.text("v8/trusted/old")).toBe("new");
  });

  describe("the legacy token (migration)", () => {
    it("reads and writes only its own namespace before the cutover", async () => {
      expect((await put("/v8/artifacts/abc?teamId=trusted", "x", LEGACY)).status).toBe(202);
      expect(bucket.keys()).toEqual(["v8/pr/abc"]);
      expect((await call("/v8/artifacts/abc", {}, PR)).status).toBe(200);
      expect((await call("/v8/artifacts/abc", {}, TRUSTED)).status).toBe(404);
    });

    it("only reads from the cutover on", async () => {
      env = { ...env, TURBO_CACHE_LEGACY_WRITES_UNTIL: "2000-01-01T00:00:00Z" };
      bucket.seed("v8/pr/abc", "kept");
      expect((await put("/v8/artifacts/def", "x", LEGACY)).status).toBe(403);
      expect((await call("/v8/artifacts/abc", {}, LEGACY)).status).toBe(200);
    });

    it("works alone, with an empty token table", async () => {
      env = { ...env, TURBO_CACHE_TOKENS: "[]" };
      expect((await call("/v8/artifacts/status", {}, LEGACY)).status).toBe(200);
      expect((await call("/v8/artifacts/status", {}, TRUSTED)).status).toBe(401);
    });

    it("fails closed without a namespace or cutover", async () => {
      expect((await call("/v8/artifacts/status", {}, LEGACY)).status).toBe(200);
      env = { ...env, TURBO_CACHE_LEGACY_NAMESPACE: undefined };
      expect((await call("/v8/artifacts/status", {}, TRUSTED)).status).toBe(503);
    });
  });

  it("misses an artifact older than the TTL", async () => {
    bucket.seed("v8/trusted/old", "x", { uploaded: new Date(Date.now() - 61_000) });
    expect((await call("/v8/artifacts/old")).status).toBe(404);
    expect((await call("/v8/artifacts/old", { method: "HEAD" })).status).toBe(404);
  });

  it("refuses an artifact over the size setting with 413", async () => {
    const response = await put("/v8/artifacts/big", "x".repeat(17));
    expect(response.status).toBe(413);
    expect(bucket.keys()).toEqual([]);
  });

  it("requires a Content-Length on upload", async () => {
    const response = await call("/v8/artifacts/abc", { method: "PUT", body: "x" });
    expect(response.status).toBe(411);
  });

  it("refuses a hash that is not letters and digits", async () => {
    expect((await call("/v8/artifacts/a.b")).status).toBe(400);
  });

  it("answers the artifacts query per hash", async () => {
    bucket.seed("v8/trusted/aaa", "four", { customMetadata: { tag: "sig", duration: "12" } });
    const response = await call("/v8/artifacts?teamId=team_1", {
      method: "POST",
      body: JSON.stringify({ hashes: ["aaa", "bbb"] }),
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      aaa: { size: 4, taskDurationMs: 12, tag: "sig" },
      bbb: { error: { message: "Artifact not found" } },
    });
  });

  it("refuses a query over the hash setting or with a bad body", async () => {
    const over = await call("/v8/artifacts", {
      method: "POST",
      body: JSON.stringify({ hashes: ["a", "b", "c"] }),
    });
    expect(over.status).toBe(400);
    const bad = await call("/v8/artifacts", { method: "POST", body: "nope" });
    expect(bad.status).toBe(400);
  });

  it("refuses other methods with 405", async () => {
    expect((await call("/v8/artifacts/abc", { method: "DELETE" })).status).toBe(405);
    expect((await call("/v8/artifacts/status", { method: "POST" })).status).toBe(405);
    expect((await call("/v8/artifacts")).status).toBe(405);
  });
});
