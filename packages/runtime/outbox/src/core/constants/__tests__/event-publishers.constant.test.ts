/**
 * Stackra file contract:
 * Purpose: unit tests of `EVENT_PUBLISHERS`: it names every shipped `EventPublisher` driver by its file prefix, `broker`
 *          first, and it is the shipped schema's `publisher` enum with `broker` its default (STA-3846).
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0142 (decision 1); ADR 0542 (decision 4).
 */
import { describe, expect, it } from "@stackra/testing";

import { EVENT_PUBLISHERS } from "#core/constants/event-publishers.constant";
import { OUTBOX_CONFIG_SCHEMA } from "#core/constants/outbox-config-schema.constant";
import { BrokerEventPublisherDriver } from "#core/drivers/broker-event-publisher.driver";
import { InboxEventPublisherDriver } from "#node/drivers/inbox-event-publisher.driver";

/** `BrokerEventPublisherDriver` to `broker`: the class name less the port and kind, in lower case. */
const driverName = (type: { readonly name: string }): string =>
  type.name.replace(/EventPublisherDriver$/, "").toLowerCase();

describe("EVENT_PUBLISHERS", () => {
  it("names every shipped EventPublisher driver once, broker first", () => {
    expect([...EVENT_PUBLISHERS]).toEqual(
      [BrokerEventPublisherDriver, InboxEventPublisherDriver].map(driverName),
    );
  });

  it("is the schema's publisher enum, defaulting to broker", () => {
    expect(OUTBOX_CONFIG_SCHEMA.shape.publisher.unwrap().options).toEqual([...EVENT_PUBLISHERS]);
    expect(OUTBOX_CONFIG_SCHEMA.parse({}).publisher).toBe("broker");
  });
});
