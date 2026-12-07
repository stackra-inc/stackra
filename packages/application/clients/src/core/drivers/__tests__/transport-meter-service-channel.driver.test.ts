/**
 * Stackra file contract:
 * Purpose: proves `TransportMeterServiceChannelDriver` calls the usage service's `usage.meters.meter.total@1`
 *          (`GET /app/meters/total`) with the meter and the window as ISO text, resolves the answer decoded to
 *          `MeterTotalWire` (other fields dropped), and lets a transport failure through for the reader to fail closed on.
 * Boundary: unit tier; a recording `ClientTransport` that decodes with the request's own output schema.
 * Runtime: node
 * Governing contract: ADR 0216 (decisions 3 and 5, as amended 2026-12-07); ADR 0260 (decisions 3 and 6); STA-3542.
 */
import { HttpMethod } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { ClientTransport } from "#contracts/ports/client-transport.port";
import type { ClientRequest } from "#contracts/types/client-request.type";
import { TransportMeterServiceChannelDriver } from "#core/drivers/transport-meter-service-channel.driver";

/** The December 2026 window. */
const FROM = new Date("2026-12-01T00:00:00.000Z");

/** Its exclusive end. */
const TO = new Date("2027-01-01T00:00:00.000Z");

/** The usage service's answer, with a field the wire type does not carry. */
const ANSWER = {
  scopeId: "scp_01j9z3k4m5n6p7q8r9s0t1v2w1",
  meter: "ai.tokens",
  from: FROM.toISOString(),
  to: TO.toISOString(),
  total: 1200,
  maxAgeSeconds: 5,
  kind: "sum",
};

/** Records each sent request and answers it, or fails. */
class RecordingClientTransport extends ClientTransport {
  /** Requests sent, oldest first. */
  readonly sent: ClientRequest[] = [];

  /** What a send resolves, decoded, or rejects with when it is an Error. */
  private readonly answer: unknown;

  /**
   * @param answer - what a send resolves, decoded, or rejects with when it is an Error.
   */
  constructor(answer: unknown) {
    super();
    this.answer = answer;
  }

  /** Records the request and answers it through its output schema. */
  send(request: ClientRequest): Promise<unknown> {
    this.sent.push(request);
    return this.answer instanceof Error
      ? Promise.reject(this.answer)
      : Promise.resolve(request.output.parse(this.answer));
  }

  /** Never used: the driver only reads. */
  queue(): Promise<void> {
    return Promise.reject(new TypeError("not queued"));
  }
}

/** Guards the one call a product makes to read a quota's billed usage. */
describe(TransportMeterServiceChannelDriver, () => {
  /** The key, the route and the input; the answer trimmed to the wire type. */
  it("reads the meter's total in the call's scope from the usage service", async () => {
    const transport = new RecordingClientTransport(ANSWER);

    const wire = await new TransportMeterServiceChannelDriver(transport).total(
      "ai.tokens",
      FROM,
      TO,
    );

    expect(transport.sent).toMatchObject([
      {
        key: "usage.meters.meter.total@1",
        kind: "query",
        endpoint: { method: HttpMethod.Get, path: "/app/meters/total" },
        input: { meter: "ai.tokens", from: FROM.toISOString(), to: TO.toISOString() },
      },
    ]);
    expect(wire).toEqual({
      scopeId: "scp_01j9z3k4m5n6p7q8r9s0t1v2w1",
      meter: "ai.tokens",
      from: FROM.toISOString(),
      to: TO.toISOString(),
      total: 1200,
      maxAgeSeconds: 5,
    });
  });

  /** A failure reaches the reader, which fails closed on it. */
  it("lets a transport failure through", async () => {
    const transport = new RecordingClientTransport(new TypeError("unreachable"));

    await expect(
      new TransportMeterServiceChannelDriver(transport).total("ai.tokens", FROM, TO),
    ).rejects.toThrow("unreachable");
  });
});
