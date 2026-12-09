/**
 * Stackra file contract:
 * Purpose: unit tests of `engineRootOf`: the engine tree of a member sits in the per-user engine cache, under its
 *          workspace's folder at the member's own path, so two members of one workspace are siblings there and two
 *          workspaces never share a folder; `STACKRA_ENGINE_CACHE` and `XDG_CACHE_HOME` move it, a relative one does not.
 * Boundary: test only; reads a temporary folder it makes.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0091 (amendment of 2026-12-09); STA-3916.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterAll, describe, expect, it } from "@stackra/testing";

import { engineRootOf } from "#node/functions/engine-root-of.function";

const scratch = mkdtempSync(join(tmpdir(), "engine-root-of-"));
const workspace = join(scratch, "repo");
mkdirSync(join(workspace, "services", "shop"), { recursive: true });
mkdirSync(join(workspace, "services", "billing"), { recursive: true });
writeFileSync(join(workspace, "pnpm-workspace.yaml"), "packages: []\n");

afterAll(() => rmSync(scratch, { recursive: true, force: true }));

describe("engineRootOf", () => {
  it("puts the member at its own path under its workspace's folder in the engine cache", () => {
    const shop = engineRootOf(join(workspace, "services", "shop"), { env: {}, home: "/home/me" });
    expect(shop).toMatch(
      /^\/home\/me\/\.cache\/stackra\/engine\/apps\/[0-9a-f]{16}\/services\/shop$/,
    );
    const billing = engineRootOf(join(workspace, "services", "billing"), {
      env: {},
      home: "/home/me",
    });
    expect(dirname(billing)).toBe(dirname(shop));
  });

  it("gives another workspace another folder", () => {
    const other = join(scratch, "other");
    mkdirSync(join(other, "services", "shop"), { recursive: true });
    writeFileSync(join(other, "pnpm-workspace.yaml"), "packages: []\n");
    const options = { env: {}, home: "/home/me" };
    expect(engineRootOf(join(other, "services", "shop"), options)).not.toBe(
      engineRootOf(join(workspace, "services", "shop"), options),
    );
  });

  it("follows STACKRA_ENGINE_CACHE, then XDG_CACHE_HOME, and ignores a relative one", () => {
    const member = join(workspace, "services", "shop");
    expect(engineRootOf(member, { env: { STACKRA_ENGINE_CACHE: "/cache" } })).toMatch(
      /^\/cache\/apps\//,
    );
    expect(engineRootOf(member, { env: { XDG_CACHE_HOME: "/xdg" } })).toMatch(
      /^\/xdg\/stackra\/engine\/apps\//,
    );
    expect(engineRootOf(member, { env: { XDG_CACHE_HOME: "rel" }, home: "/h" })).toMatch(
      /^\/h\/\.cache\/stackra\/engine\/apps\//,
    );
  });
});
