/**
 * Stackra file contract:
 * Purpose: unit tests of the `RemoteToolSource` port: an abstract port class a driver extends, never constructed bare.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); wave-3 plan Q14; STA-3540.
 */
import { Port } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { RemoteToolSource } from "#contracts/ports/remote-tool-source.port";

describe("RemoteToolSource", () => {
  it("is a port", () => {
    expect(Object.getPrototypeOf(RemoteToolSource)).toBe(Port);
    expect(RemoteToolSource.name).toBe("RemoteToolSource");
  });
});
