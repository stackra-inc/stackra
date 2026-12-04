/**
 * Stackra file contract:
 * Purpose: unit tests of `EngineFetchCommand` on the console: `stackra engine fetch` says where the delivered engine
 *          is (and that it was already cached), carries the delivery as `--json` data, and exits 1 with the reason
 *          when the engine cannot be delivered (the offline case).
 * Boundary: test only; `deliverEngine` is replaced, so nothing is downloaded or written.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0506; amendment 2026-12-04 loop 1, step 8.
 */
import { runCommandForTest } from "@stackra/console/testing";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { EngineFetchCommand } from "#node/commands/engine-fetch.command";
import { EngineUnavailableError } from "#node/engine/errors/engine-unavailable.error";
import { deliverEngine } from "#node/engine/functions/deliver-engine.function";

vi.mock("#node/engine/functions/deliver-engine.function", () => ({ deliverEngine: vi.fn() }));

const BINARY = "/home/ana/.cache/stackra/engine/1.58.10/engine/bin/encore";

describe("EngineFetchCommand", () => {
  it("delivers the engine and says where it is", async () => {
    vi.mocked(deliverEngine).mockResolvedValueOnce({
      binary: BINARY,
      version: "1.58.10",
      source: "download",
    });
    const text = await runCommandForTest([EngineFetchCommand], ["engine:fetch"]);
    expect(text.exitCode).toBe(0);
    expect(text.stdout).toContain(`the engine 1.58.10 is delivered: ${BINARY}`);

    vi.mocked(deliverEngine).mockResolvedValueOnce({
      binary: BINARY,
      version: "1.58.10",
      source: "cache",
    });
    const json = await runCommandForTest([EngineFetchCommand], ["engine:fetch", "--json"]);
    expect(json.json).toEqual({
      ok: true,
      data: { binary: BINARY, version: "1.58.10", source: "cache" },
    });
  });

  it("exits 1 with the next step when the engine cannot be delivered", async () => {
    vi.mocked(deliverEngine).mockRejectedValueOnce(
      new EngineUnavailableError("the engine is not in the cache and the host cannot be reached"),
    );
    const result = await runCommandForTest([EngineFetchCommand], ["engine:fetch"]);
    expect(result.exitCode).toBe(1);
    expect(`${result.stdout}${result.stderr}`).toContain("cannot be reached");
  });
});
