/**
 * Stackra file contract:
 * Purpose: unit test of the guard's upgrade path through `syncAgents` (review finding L3). With a shipped-guard list
 *          that also names an older guard, an app holding that older copy gets "an older guard" drift from check, and
 *          sync replaces it with the current asset byte for byte; check then passes.
 * Boundary: test only; `SHIPPED_GUARD_SHA256` is replaced by a list holding a stand-in older guard's hash and the
 *           current `GUARD_SHA256`. Writes small repositories under the OS temp directory.
 * Runtime: node (vitest)
 * Governing contract: Stackra ADR 0293 (the agent permission tiers); ADR 0022 (test placement); STA-3268.
 */
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { kitAssetPath } from "#node/functions/kit-asset-path.function";
import { syncAgents } from "#node/functions/sync-agents.function";

// Hoisted with the mock below: the stand-in for a guard an earlier release shipped.
const { OLD } = vi.hoisted(() => ({ OLD: "// a guard an earlier release shipped\n" }));

vi.mock("#core/constants/shipped-guard-sha256.constant", async () => {
  const { createHash } = await import("node:crypto");
  const { GUARD_SHA256 } = await import("#core/constants/guard-sha256.constant");
  return {
    SHIPPED_GUARD_SHA256: Object.freeze([
      createHash("sha256").update(OLD).digest("hex"),
      GUARD_SHA256,
    ]),
  };
});

describe("syncAgents upgrades an older shipped guard", () => {
  it("reports it as an older guard, then replaces it with the current asset", () => {
    const root = mkdtempSync(join(tmpdir(), "agents-upgrade-"));
    mkdirSync(join(root, ".agents/hooks"), { recursive: true });
    mkdirSync(join(root, ".opencode/plugins"), { recursive: true });
    writeFileSync(join(root, ".agents/hooks/guard.mjs"), OLD);
    writeFileSync(
      join(root, ".opencode/plugins/guard.mjs"),
      'export const GUARD = new URL("../../.agents/hooks/guard.mjs", import.meta.url);\n',
    );
    expect(syncAgents(root, { check: true }).drift).toEqual([
      ".agents/hooks/guard.mjs: an older guard",
    ]);
    const sync = syncAgents(root);
    expect(sync.conflict).toEqual([]);
    expect(sync.written).toEqual([".agents/hooks/guard.mjs"]);
    expect(
      readFileSync(join(root, ".agents/hooks/guard.mjs")).equals(
        readFileSync(kitAssetPath("hooks/guard.mjs")),
      ),
    ).toBe(true);
    const again = syncAgents(root, { check: true });
    expect([...again.drift, ...again.conflict, ...again.broken]).toEqual([]);
  });
});
