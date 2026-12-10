/**
 * Stackra file contract:
 * Purpose: unit tests of `fakeEgressRuntime`: it answers from its table, `"*"` answers any other name, an unlisted
 *          name does not resolve, and `connect` hands the request to the global `fetch` a test stubbed.
 * Boundary: test only; the global fetch is a stub.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0546 (decision 5).
 */
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { fakeEgressRuntime } from "#testing/fakes/egress-runtime.fake";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe(fakeEgressRuntime, () => {
  it("resolves from its table", async () => {
    const runtime = fakeEgressRuntime({
      "a.example": ["10.0.0.1", "fd00::1"],
      "*": ["93.184.215.14"],
    });
    expect(await runtime.resolve?.("a.example")).toEqual([
      { address: "10.0.0.1", family: 4 },
      { address: "fd00::1", family: 6 },
    ]);
    expect(await runtime.resolve?.("b.example")).toEqual([{ address: "93.184.215.14", family: 4 }]);
    await expect(fakeEgressRuntime({}).resolve?.("b.example")).rejects.toThrow(/ENOTFOUND/);
  });

  it("connects through the global fetch", async () => {
    const stub = vi.fn(() => Promise.resolve(new Response("stubbed")));
    vi.stubGlobal("fetch", stub);
    const response = await fakeEgressRuntime({}).connect(
      new Request("https://a.example/"),
      undefined,
    );
    expect(await response.text()).toBe("stubbed");
    expect(stub).toHaveBeenCalledOnce();
  });
});
