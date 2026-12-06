/**
 * Stackra file contract:
 * Purpose: the consumer contract of the `./worker` entry: exactly the Cloudflare Queues broker publisher and queue
 *          drivers, the job batch consumer and the minute sweep, the symbols gen's Workers wiring and entry import from
 *          `@stackra/queue/worker`.
 * Boundary: test only; imports the stand-in barrel through its `#worker` alias, with the Workers binding lookup mocked
 *           so the module loads in Node.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0294 (decision 15);
 *                     ADR 0542.
 */
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import * as worker from "#worker/index";

vi.mock("#worker/functions/worker-binding.function", () => ({ workerBinding: () => undefined }));

describe("@stackra/queue/worker", () => {
  it("exports exactly its values", () => {
    expect(Object.keys(worker).sort()).toEqual([
      "CloudflareQueuesBrokerPublisherDriver",
      "CloudflareQueuesQueueDriver",
      "consumeJobBatch",
      "publishDueJobs",
    ]);
  });
});
