/**
 * Stackra file contract:
 * Purpose: the consumer contract of the `./worker` entry of @stackra/filesystem: exactly `R2FileSystemDriver`, the value
 *          the generated Workers wiring imports for `filesystem.disk: r2` (ADR 0542).
 * Boundary: test only; imports the stand-in barrel through its `#worker` alias, with the Workers binding lookup mocked
 *           so the module loads in Node.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0542.
 */
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import * as worker from "#worker/index";

vi.mock("#worker/functions/worker-binding.function", () => ({ workerBinding: () => undefined }));

describe("@stackra/filesystem/worker", () => {
  it("exports exactly the R2 disk", () => {
    expect(Object.keys(worker)).toEqual(["R2FileSystemDriver"]);
  });
});
