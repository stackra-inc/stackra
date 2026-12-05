/**
 * Stackra file contract:
 * Purpose: unit tests of `statusOutput` (re-review residual): the tools are only ever taken from their absolute system
 *          places, never through `PATH`, and a tool found in none of them answers "" (so the check refuses) without
 *          running anything.
 * Boundary: test only; the existence check is a fake, and the one real run is `ps` on this test process.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3299 (re-review).
 */
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { SYSTEM_TOOLS } from "#node/engine/constants/system-tools.constant";
import { statusOutput } from "#node/engine/functions/status-output.function";

describe(statusOutput, () => {
  it("knows each tool only by absolute paths", () => {
    for (const paths of Object.values(SYSTEM_TOOLS))
      for (const path of paths) expect(path.startsWith("/")).toBe(true);
  });

  it("answers nothing when the tool is in none of its places, and runs nothing", () => {
    const exists = vi.fn((_path: string) => false);
    expect(statusOutput("lsof", ["-v"], exists)).toBe("");
    expect(exists.mock.calls.map(([path]) => path)).toEqual([...SYSTEM_TOOLS.lsof]);
  });

  it("runs the first tool that exists", () => {
    // `ps` of this very process: read-only, and present on every machine the tests run on.
    expect(statusOutput("ps", ["-o", "pid=", "-p", String(process.pid)]).trim()).toBe(
      String(process.pid),
    );
  });
});
