/**
 * Stackra file contract:
 * Purpose: tests of the KV packument cache (STA-2154): a cached body is keyed by the package revision, so a publish,
 *          a dist-tag write or removal and a deprecation are served at once even while KV still holds the old body
 *          (eventual consistency: another location's copy, or a racing miss that stored it after the write); the body
 *          is stored after the answer with the configured TTL; a failing KV read or write never fails an install;
 *          every write drops the unversioned keys of the code before STA-2154, so a rollback never serves a body
 *          older than the write, and a failed drop never fails the write.
 * Boundary: test only; D1 is node:sqlite with the real migrations, everything else in memory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0453 (decisions 3, 8 and 9); STA-2154.
 */
import { createTestRegistry } from "#src/__tests__/fixtures/registry.fixture";

const CORE = { name: "@stackra/core", version: "0.1.0", license: "MIT", description: "Core" };
const INSTALL = "application/vnd.npm.install-v1+json";

type Registry = Awaited<ReturnType<typeof createTestRegistry>>;

/** The packument as an installer reads it, in the full or the abbreviated form. */
const packument = async (
  registry: Registry,
  abbreviated: boolean,
): Promise<{
  "dist-tags": Record<string, string>;
  versions: Record<string, { deprecated?: string }>;
}> => {
  const response = await registry.request("/@stackra/core", abbreviated ? { accept: INSTALL } : {});
  expect(response.status).toBe(200);
  return (await response.json()) as never;
};

/**
 * Reads both forms (so both are cached), runs `write`, then puts every cached body back as it was before the write:
 * what another Cloudflare location still serves for about a minute after a delete, and what a miss rendered just
 * before the write stores just after it.
 */
async function writeWhileKvIsStale(
  registry: Registry,
  write: () => Promise<Response>,
): Promise<void> {
  await packument(registry, false);
  await packument(registry, true);
  await Promise.all(registry.deferred);
  const stale = new Map(registry.cache.values);
  // Both forms of the current revision are cached (older revisions may be there too).
  expect(
    [...stale.keys()].filter((key) => key.startsWith("packument:")).length,
  ).toBeGreaterThanOrEqual(2);
  expect((await write()).status).toBeLessThan(300);
  for (const [key, value] of stale) registry.cache.values.set(key, value);
}

describe("the KV packument cache (STA-2154)", () => {
  let registry: Registry;

  beforeEach(async () => {
    registry = await createTestRegistry();
    expect((await registry.publish(CORE)).status).toBe(201);
  });

  it.each([false, true])(
    "serves a new version at once while KV holds the old body (abbreviated: %s)",
    async (abbreviated) => {
      await writeWhileKvIsStale(registry, () => registry.publish({ ...CORE, version: "0.2.0" }));
      const read = await packument(registry, abbreviated);
      expect(Object.keys(read.versions)).toEqual(["0.1.0", "0.2.0"]);
      expect(read["dist-tags"].latest).toBe("0.2.0");
    },
  );

  it("serves a dist-tag set or removed at once while KV holds the old body", async () => {
    const token = await registry.publishToken("@stackra/core");
    const path = "/-/package/@stackra%2fcore/dist-tags/beta";
    await writeWhileKvIsStale(registry, () =>
      registry.request(path, { method: "PUT", token, body: "0.1.0" }),
    );
    expect((await packument(registry, true))["dist-tags"]).toEqual({
      beta: "0.1.0",
      latest: "0.1.0",
    });
    await writeWhileKvIsStale(registry, () => registry.request(path, { method: "DELETE", token }));
    expect((await packument(registry, true))["dist-tags"]).toEqual({ latest: "0.1.0" });
  });

  it("serves a deprecation at once while KV holds the old body", async () => {
    const token = await registry.publishToken("@stackra/core");
    await writeWhileKvIsStale(registry, () =>
      registry.request("/@stackra%2fcore", {
        method: "PUT",
        token,
        body: { name: "@stackra/core", versions: { "0.1.0": { ...CORE, deprecated: "use 0.2" } } },
      }),
    );
    expect((await packument(registry, true)).versions["0.1.0"]?.deprecated).toBe("use 0.2");
  });

  it("moves the revision forward with every packument change, in the writing transaction", async () => {
    const rev = (): number =>
      Number(
        registry.sqlite.prepare("SELECT rev FROM packages WHERE name = ?").get("@stackra/core")
          ?.rev,
      );
    const moves = async (write: () => Promise<unknown>): Promise<boolean> => {
      const before = rev();
      await write();
      return rev() > before;
    };
    const token = await registry.publishToken("@stackra/core");
    const tag = (method: string, version?: string) => () =>
      registry.request("/-/package/@stackra%2fcore/dist-tags/beta", {
        method,
        token,
        ...(version === undefined ? {} : { body: version }),
      });
    const deprecate = (message: string) => () =>
      registry.request("/@stackra%2fcore", {
        method: "PUT",
        token,
        body: { name: "@stackra/core", versions: { "0.1.0": { ...CORE, deprecated: message } } },
      });
    expect(rev()).toBeGreaterThan(0);
    expect(await moves(() => registry.publish({ ...CORE, version: "0.2.0" }))).toBe(true);
    expect(await moves(tag("PUT", "0.1.0"))).toBe(true);
    expect(await moves(tag("PUT", "0.2.0"))).toBe(true);
    expect(await moves(tag("DELETE"))).toBe(true);
    expect(await moves(deprecate("use 0.2"))).toBe(true);
    // A refused write, a repeated deprecation and a read change nothing.
    expect(await moves(tag("PUT", "9.9.9"))).toBe(false);
    expect(await moves(deprecate("use 0.2"))).toBe(false);
    expect(await moves(() => registry.request("/@stackra/core"))).toBe(false);
  });

  it("keeps a revision that a write by any code moved (the triggers, not the handler)", async () => {
    const before = Number(
      registry.sqlite.prepare("SELECT rev FROM packages WHERE name = ?").get("@stackra/core")?.rev,
    );
    registry.sqlite
      .prepare("UPDATE dist_tags SET version = version WHERE name = ?")
      .run("@stackra/core");
    expect(
      Number(
        registry.sqlite.prepare("SELECT rev FROM packages WHERE name = ?").get("@stackra/core")
          ?.rev,
      ),
    ).toBe(before + 1);
  });

  it("stores a rendered body after the answer, keyed by revision, with the configured TTL", async () => {
    registry.cache.calls.length = 0;
    await packument(registry, true);
    expect(registry.cache.calls.map((call) => call.method)).toEqual(["get", "put"]);
    const rev = registry.sqlite
      .prepare("SELECT rev FROM packages WHERE name = ?")
      .get("@stackra/core")?.rev;
    expect(registry.cache.calls[1]?.args[0]).toBe(
      `packument:abbreviated:@stackra/core:${String(rev)}`,
    );
    expect(registry.cache.calls[1]?.args[2]).toEqual({ expirationTtl: 86_400 });
    await packument(registry, true);
    expect(registry.cache.calls.map((call) => call.method)).toEqual(["get", "put", "get"]);
  });

  it("answers from D1 when KV refuses a read or a write (429, an outage)", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(registry.cache, "get").mockRejectedValue(new Error("KV GET failed: 503"));
    vi.spyOn(registry.cache, "put").mockRejectedValue(
      new Error("KV PUT failed: 429 Too Many Requests"),
    );
    const read = await packument(registry, true);
    expect(Object.keys(read.versions)).toEqual(["0.1.0"]);
    await expect(Promise.all(registry.deferred)).resolves.toBeDefined();
    expect(errors.mock.calls.map((call) => call[1])).toEqual([
      "packument cache read failed:",
      "packument cache write failed:",
    ]);
    errors.mockRestore();
  });

  describe("the unversioned keys of the code before STA-2154 (a rollback reads them)", () => {
    const LEGACY = ["packument:full:@stackra/core", "packument:abbreviated:@stackra/core"];
    const OTHER = "packument:full:@stackra/other";

    /** Stores the pre-STA-2154 keys as the old Worker left them, runs `write`, and settles the deferred work. */
    const writeOverLegacy = async (write: () => Promise<Response>): Promise<Response> => {
      for (const key of [...LEGACY, OTHER]) registry.cache.values.set(key, '{"stale":true}');
      const response = await write();
      await Promise.all(registry.deferred);
      return response;
    };

    it.each([
      ["a publish", () => registry.publish({ ...CORE, version: "0.2.0" })],
      [
        "a dist-tag set",
        async () =>
          registry.request("/-/package/@stackra%2fcore/dist-tags/beta", {
            method: "PUT",
            token: await registry.publishToken("@stackra/core"),
            body: "0.1.0",
          }),
      ],
      [
        "a dist-tag removal",
        async () =>
          registry.request("/-/package/@stackra%2fcore/dist-tags/beta", {
            method: "DELETE",
            token: await registry.publishToken("@stackra/core"),
          }),
      ],
      [
        "a deprecation",
        async () =>
          registry.request("/@stackra%2fcore", {
            method: "PUT",
            token: await registry.publishToken("@stackra/core"),
            body: { name: "@stackra/core", versions: { "0.1.0": { ...CORE, deprecated: "old" } } },
          }),
      ],
    ] as const)("leaves no unversioned key of the package behind after %s", async (_, write) => {
      const response = await writeOverLegacy(write);
      expect(response.status).toBeLessThan(300);
      for (const key of LEGACY) expect(registry.cache.values.has(key)).toBe(false);
      // Only the written package's keys go.
      expect(registry.cache.values.has(OTHER)).toBe(true);
    });

    it("keeps the write when KV refuses the delete, and logs it", async () => {
      const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
      vi.spyOn(registry.cache, "delete").mockRejectedValue(
        new Error("KV DELETE failed: 429 Too Many Requests"),
      );
      const response = await writeOverLegacy(() => registry.publish({ ...CORE, version: "0.2.0" }));
      expect(response.status).toBe(201);
      expect(errors.mock.calls.map((call) => call[1])).toEqual([
        "packument cache legacy delete failed:",
      ]);
      expect(Object.keys((await packument(registry, true)).versions)).toEqual(["0.1.0", "0.2.0"]);
      errors.mockRestore();
    });

    it("never deletes on a read", async () => {
      registry.cache.calls.length = 0;
      await packument(registry, false);
      await packument(registry, true);
      await Promise.all(registry.deferred);
      expect(registry.cache.calls.filter((call) => call.method === "delete")).toEqual([]);
    });
  });

  it("answers 404 for an unknown package without touching KV", async () => {
    registry.cache.calls.length = 0;
    expect((await registry.request("/@stackra/nothing")).status).toBe(404);
    expect(
      registry.cache.calls.filter(
        (call) => call.args[0] !== undefined && String(call.args[0]).startsWith("packument:"),
      ),
    ).toEqual([]);
  });
});
