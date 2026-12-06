/**
 * Stackra file contract:
 * Purpose: unit tests of `roomNamespace`: it answers the namespace bound under the configured name and refuses a
 *          missing binding or one that is not a Durable Object namespace, naming the binding.
 * Boundary: test only; the binding lookup (`cloudflare:workers`) is mocked.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decisions 4 and 5).
 */
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { roomNamespace } from "#worker/functions/room-namespace.function";

/** The Worker's bindings. */
const worker = vi.hoisted(() => ({
  bindings: {
    ROOMS: { idFromName: () => "id", get: () => ({ fetch: async () => new Response() }) },
    CACHE: { get: async () => null },
  } as Record<string, unknown>,
}));

vi.mock("#worker/functions/worker-binding.function", () => ({
  workerBinding: (name: string) => worker.bindings[name],
}));

describe("roomNamespace", () => {
  it("answers the namespace bound under the name", () => {
    expect(roomNamespace("ROOMS")).toBe(worker.bindings["ROOMS"]);
  });

  it("refuses a missing binding or one that is not a namespace", () => {
    expect(() => roomNamespace("MISSING")).toThrow(/"MISSING"/);
    expect(() => roomNamespace("CACHE")).toThrow(TypeError);
  });
});
