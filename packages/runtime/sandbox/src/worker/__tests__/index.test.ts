/**
 * Stackra file contract:
 * Purpose: the consumer contract of the `./worker` entry: the `cloudflare_containers` driver is its only value.
 * Boundary: test only; the binding lookup (`cloudflare:workers`) is mocked, since the entry imports it.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0294 (decision 15); ADR 0542.
 */
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

vi.mock("#worker/functions/worker-binding.function", () => ({ workerBinding: () => undefined }));

describe("@stackra/sandbox/worker", () => {
  it("exports exactly its values", async () => {
    const worker = await import("#worker/index");
    expect(Object.keys(worker).sort()).toEqual(["CloudflareContainersSandboxHostDriver"]);
  });
});
