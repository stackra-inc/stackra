/**
 * Stackra file contract:
 * Purpose: tests of the publish path's hardening from the 9 December security audit (STA-3976): dist-tag names
 *          (`distTagRefusal`, the dist-tag route and a publish body's tags, F3), the capped body read that does not
 *          trust `Content-Length` (F5), the conditional R2 put that a racing writer cannot overwrite (F6), and the
 *          append-only `audit_events` table (F8).
 * Boundary: test only; D1 is node:sqlite with the real migrations, everything else in memory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0453 (decisions 6, 7 and 19, as amended 2026-12-09).
 */
import { createTestRegistry } from "#src/__tests__/fixtures/registry.fixture";
import { readCappedText } from "#src/http/read-capped-text";
import { tarballKey } from "#src/npm/tarball-key";
import { distTagRefusal } from "#src/publish/dist-tag-refusal";

const CORE = { name: "@stackra/core", version: "0.1.0", license: "MIT", description: "Core" };

describe("distTagRefusal", () => {
  it.each(["latest", "next", "canary", "beta-2", "rc.1", "xyz", "victory"])("allows %s", (tag) => {
    expect(distTagRefusal(tag)).toBeNull();
  });

  it.each([
    "1",
    "1.x",
    "v2",
    "x",
    "X",
    "x.1",
    "v1.2.3",
    "^1",
    "~1",
    ">=1",
    "*",
    "",
    "-next",
    "a b",
  ])("refuses %j", (tag) => {
    expect(distTagRefusal(tag)).not.toBeNull();
  });
});

describe("publish hardening", () => {
  it("refuses a range-like dist-tag on the dist-tag route but still removes one", async () => {
    const registry = await createTestRegistry();
    expect((await registry.publish(CORE)).status).toBe(201);
    const token = await registry.publishToken(CORE.name);
    const put = await registry.request("/-/package/@stackra%2fcore/dist-tags/1.x", {
      method: "PUT",
      token,
      body: "0.1.0",
    });
    expect(put.status).toBe(400);
    expect(((await put.json()) as { error: string }).error).toBe(
      "dist-tag 1.x looks like a semver range",
    );
    const removed = await registry.request("/-/package/@stackra%2fcore/dist-tags/1.x", {
      method: "DELETE",
      token,
    });
    expect(removed.status).toBe(201);
  });

  it("refuses a publish body that points a range-like tag at the version, before storing anything", async () => {
    const registry = await createTestRegistry();
    const response = await registry.publish(CORE, { tags: { latest: "0.1.0", v0: "0.1.0" } });
    expect(response.status).toBe(400);
    expect(registry.tarballs.objects.size).toBe(0);
  });

  it("refuses a body over the limit even when Content-Length is missing", async () => {
    const chunks = [new Uint8Array(600), new Uint8Array(600)];
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(chunk);
        controller.close();
      },
    });
    const request = new Request("https://npm.figentra.com/@stackra%2fcore", {
      method: "PUT",
      body: stream,
      // Node's fetch needs `duplex` for a streamed body; the Workers runtime ignores it.
      duplex: "half",
    } as RequestInit);
    expect(request.headers.get("content-length")).toBeNull();
    expect(await readCappedText(request, 1000)).toBeNull();
    expect(
      await readCappedText(new Request("https://x/", { method: "PUT", body: "{}" }), 1000),
    ).toBe("{}");
    const lying = new Request("https://x/", {
      method: "PUT",
      body: "{}",
      headers: { "content-length": "5000" },
    });
    expect(await readCappedText(lying, 1000)).toBeNull();
  });

  it("never overwrites a tarball another writer stored first (conditional put)", async () => {
    const registry = await createTestRegistry();
    // A racing publish of the same version stored other bytes a moment earlier.
    await registry.tarballs.put(tarballKey(CORE.name, CORE.version), new Uint8Array([1, 2, 3]), {
      customMetadata: { sha256: "other" },
    });
    const response = await registry.publish(CORE);
    expect(response.status).toBe(409);
    expect(registry.tarballs.objects.get(tarballKey(CORE.name, CORE.version))?.bytes).toEqual(
      new Uint8Array([1, 2, 3]),
    );
    const put = registry.tarballs.calls.find(
      (call) => call.method === "put" && call.args[0] === tarballKey(CORE.name, CORE.version),
    );
    expect(put).toBeDefined();
  });

  it("keeps audit_events append-only", async () => {
    const registry = await createTestRegistry();
    expect((await registry.publish(CORE)).status).toBe(201);
    expect(() => registry.sqlite.exec("UPDATE audit_events SET actor = 'someone'")).toThrow(
      "audit_events is append-only",
    );
    expect(() => registry.sqlite.exec("DELETE FROM audit_events")).toThrow(
      "audit_events is append-only",
    );
    const rows = registry.sqlite.prepare("SELECT actor FROM audit_events").all();
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((row) => row.actor !== "someone")).toBe(true);
  });
});
