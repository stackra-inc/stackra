/**
 * Stackra file contract:
 * Purpose: unit tests of `MemoryWorkersForPlatformsDriver`: an upload is stored and read back with its tags, its
 *          migration tag and its bound classes; a later upload without migrations keeps the live tag; secret texts are
 *          masked in the stored upload and a written secret keeps its name only; tags are replaced; a removal answers
 *          whether there was a script; every call is listed.
 * Boundary: test only; in memory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (amendment of 2026-12-08); ADR 0173.
 */
import { describe, expect, it } from "@stackra/testing";

import type { WfpScriptMetadata } from "#core/types/wfp-script-metadata.type";
import type { WfpScriptUpload } from "#core/types/wfp-script-upload.type";
import { MemoryWorkersForPlatformsDriver } from "#node/drivers/memory-workers-for-platforms.driver";

/** An upload binding one class and one secret, with a migration. */
const UPLOAD: WfpScriptUpload = {
  metadata: {
    main_module: "worker.js",
    compatibility_date: "2026-12-01",
    compatibility_flags: ["nodejs_compat"],
    bindings: [
      { type: "durable_object_namespace", name: "LOCKS", class_name: "LockObject" },
      { type: "secret_text", name: "KEY", text: "fake-secret" },
    ],
    tags: ["app-shop"],
    migrations: { new_tag: "LockObject-v1", steps: [{ new_sqlite_classes: ["LockObject"] }] },
  },
  modules: [
    { name: "worker.js", type: "application/javascript+module", content: new Uint8Array([1]) },
  ],
};

describe("MemoryWorkersForPlatformsDriver", () => {
  it("stores uploads, keeps the live migration tag, masks secrets and lists every call", async () => {
    const api = new MemoryWorkersForPlatformsDriver();
    expect(await api.script("ns", "shop")).toBeNull();

    const live = await api.upload("ns", "shop", UPLOAD);
    expect(live).toEqual({
      id: "shop",
      tags: ["app-shop"],
      migrationTag: "LockObject-v1",
      classes: ["LockObject"],
    });
    const noMigrations = Object.fromEntries(
      Object.entries(UPLOAD.metadata).filter(([key]) => key !== "migrations"),
    ) as unknown as WfpScriptMetadata;
    await api.upload("ns", "shop", { ...UPLOAD, metadata: noMigrations });
    expect((await api.script("ns", "shop"))?.migrationTag).toBe("LockObject-v1");
    expect(JSON.stringify([...api.scripts.values()])).not.toContain("fake-secret");
    expect(api.scripts.get("ns/shop")?.secrets).toEqual(new Set(["KEY"]));

    await api.secret("ns", "shop", { name: "OTHER", text: "fake-other" });
    await api.tag("ns", "shop", ["app-shop", "sha-1"]);
    expect((await api.script("ns", "shop"))?.tags).toEqual(["app-shop", "sha-1"]);
    expect(api.scripts.get("ns/shop")?.secrets.has("OTHER")).toBe(true);
    expect(await api.remove("ns", "shop")).toBe(true);
    expect(await api.remove("ns", "shop")).toBe(false);
    expect(api.uploads).toBe(2);
    expect(api.calls[0]).toBe("script ns/shop");
    expect(api.calls.at(-1)).toBe("remove ns/shop");
  });
});
