/**
 * Stackra file contract:
 * Purpose: the consumer contract of the `./worker` entry of @stackra/locking: exactly `DurableObjectLockDriver` and
 *          `LockObject`, the symbols the generated Workers wiring and entry import (gen's
 *          `WORKER_DURABLE_OBJECT_CLASSES` names `LockObject`).
 * Boundary: test only; imports the stand-in barrel through its `#worker` alias, with the Workers binding lookup mocked
 *           so the module loads in Node.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269; ADR 0294 (decision 15); ADR 0542.
 */
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import * as worker from "#worker/index";

vi.mock("#worker/functions/worker-binding.function", () => ({ workerBinding: () => undefined }));

describe("@stackra/locking/worker", () => {
  it("exports exactly the Durable Object lock driver and its object class", () => {
    expect(Object.keys(worker)).toEqual(["DurableObjectLockDriver", "LockObject"]);
  });
});
