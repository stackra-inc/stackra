/**
 * Stackra file contract:
 * Purpose: the consumer contract of the `./worker` entry: exactly the integration event batch consumer and the
 *          one-pass outbox relay, the symbols gen's Workers entry imports from `@stackra/outbox/worker`.
 * Boundary: test only; imports the stand-in barrel through its `#worker` alias.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0294 (decision 15);
 *                     ADR 0542.
 */
import { describe, expect, it } from "@stackra/testing";

import * as worker from "#worker/index";

describe("@stackra/outbox/worker", () => {
  it("exports exactly its values", () => {
    expect(Object.keys(worker).sort()).toEqual(["consumeEventBatch", "relayOutbox"]);
  });
});
