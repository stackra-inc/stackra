/**
 * Stackra file contract:
 * Purpose: the agent guard asset's own checks, in the package's Vitest suite:
 *          - its bytes hash to `GUARD_SHA256`, and that hash is the newest of `SHIPPED_GUARD_SHA256`;
 *          - the kit's settings floor reads and runs the guard in exec form and in shell form, both failing closed;
 *          - the guard's node:test suite (assets/hooks/__tests__/agent-guard.test.mjs, the template's cases) passes,
 *            run as `node --test` in a child process, the way the template ran it.
 * Boundary: test only; reads the assets and spawns node on the guard's suite, which writes only temporary folders.
 * Runtime: node (vitest)
 * Governing contract: Stackra ADR 0293 (the agent permission tiers); ADR 0022 (test placement); STA-3268.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { GUARD_SHA256 } from "#core/constants/guard-sha256.constant";
import { SHIPPED_GUARD_SHA256 } from "#core/constants/shipped-guard-sha256.constant";
import { kitAssetPath } from "#node/functions/kit-asset-path.function";
import { readSettingsFloor } from "#node/functions/read-settings-floor.function";

describe("the agent guard asset", () => {
  it("is the guard this release names, and the newest one shipped", () => {
    const bytes = readFileSync(kitAssetPath("hooks/guard.mjs"));
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(GUARD_SHA256);
    expect(SHIPPED_GUARD_SHA256.at(-1)).toBe(GUARD_SHA256);
  });

  it("is run by the floor's hook in exec form and shell form, both failing closed", () => {
    const floor = readSettingsFloor();
    if (typeof floor === "string") throw new Error(floor);
    const [group] = floor.hooks.PreToolUse;
    expect(group?.hooks.map((h) => [h.command, ...(h.args ?? [])].join(" "))).toEqual([
      "node ${CLAUDE_PROJECT_DIR}/.agents/hooks/guard.mjs",
      'command node "$CLAUDE_PROJECT_DIR/.agents/hooks/guard.mjs" || exit 2',
    ]);
    expect(group?.hooks.every((h) => h.onFailure === "block")).toBe(true);
  });

  it("passes the guard's own suite", () => {
    const suite = kitAssetPath("hooks/__tests__/agent-guard.test.mjs");
    const run = spawnSync(process.execPath, ["--test", suite], {
      cwd: dirname(suite),
      encoding: "utf8",
      timeout: 120_000,
    });
    expect(run.stdout + run.stderr).toMatch(/# fail 0|ℹ fail 0/);
    expect(run.status).toBe(0);
  }, 150_000);
});
