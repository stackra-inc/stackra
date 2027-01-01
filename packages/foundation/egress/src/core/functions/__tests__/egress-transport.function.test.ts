/**
 * Stackra file contract:
 * Purpose: unit tests of `egressTransport`: it is a terminal transport (`Request` in, `Response` out) that checks
 *          every request it is given, so a retrying caller cannot reach a refused address on a later attempt.
 * Boundary: test only; a fake runtime answers DNS and the requests.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0546 (decision 3).
 */
import { describe, expect, it } from "@stackra/testing";

import { egressTransport } from "#core/functions/egress-transport.function";
import { fakeEgressRuntime } from "#testing/fakes/egress-runtime.fake";

describe(egressTransport, () => {
  it("sends an allowed request and refuses a floor one, attempt after attempt", async () => {
    const runtime = fakeEgressRuntime(
      { "a.acme.example": ["93.184.215.14"], "rebind.acme.example": ["10.0.0.1"] },
      () => Promise.resolve(new Response("ok")),
    );
    const send = egressTransport({}, runtime);
    expect((await send(new Request("https://a.acme.example/"))).status).toBe(200);
    for (let attempt = 0; attempt < 2; attempt += 1)
      await expect(send(new Request("https://rebind.acme.example/"))).rejects.toMatchObject({
        code: "egress_refused",
        reason: "floor_address",
      });
  });
});
