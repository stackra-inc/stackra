/**
 * Stackra file contract:
 * Purpose: unit tests of `checkEventBroker`: a service on @stackra/outbox whose deployed environment leaves
 *          `outbox.publisher` on `broker` and `queue.broker.driver` on (or unset to) `memory` is refused with
 *          `outbox_broker_in_memory`, naming the environment and both settings; `dev` gets the same finding as a
 *          warning; a real carrier (`topic`, `cloudflare_queues`, set through the dotted `queue.broker` key or nested
 *          under `queue`) or `outbox.publisher: inbox` passes; `test` and custom environment names are not checked;
 *          and a service without @stackra/outbox, a package, or an IR with no runway config gets nothing (STA-3846).
 * Boundary: test only; the billing IR fixture (a service declaring @stackra/outbox) with hand-written runway values.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0296; STA-3846.
 */
import { describe, expect, it } from "@stackra/testing";

import { BILLING_IR } from "#core/__tests__/fixtures/billing-ir.fixture";
import { checkEventBroker } from "#core/functions/check-event-broker.function";
import type { MemberIR } from "#core/types/member-ir.type";

/** The billing service with `config` as its runway values, per environment. */
function withRunway(config: MemberIR["runwayConfig"]): MemberIR {
  return { ...BILLING_IR, ...(config === undefined ? {} : { runwayConfig: config }) };
}

/** The template's deployed layer: jobs and events ride the generated topics. */
const TOPIC = { queue: { driver: "broker" }, "queue.broker": { driver: "topic" } };

describe(checkEventBroker, () => {
  it("refuses a deployed environment whose events would ride the memory broker, naming both settings", () => {
    const findings = checkEventBroker(
      withRunway({ staging: { queue: { driver: "broker" } }, production: TOPIC }),
    );
    expect(findings).toEqual([
      expect.objectContaining({
        code: "outbox_broker_in_memory",
        file: "runway.yaml",
        subject: "staging",
      }),
    ]);
    expect(findings[0]?.severity).toBeUndefined();
    expect(findings[0]?.message).toContain("`outbox.publisher` is `broker`");
    expect(findings[0]?.message).toContain("`queue.broker.driver` is `memory`");
    expect(findings[0]?.fix).toContain("`environments.staging.defaults.service.config`");
    expect(findings[0]?.fix).toContain("`topic`");
  });

  it("refuses an explicit memory broker under queue, in every deployed environment", () => {
    const memory = { queue: { driver: "memory", broker: { driver: "memory" } } };
    expect(
      checkEventBroker(withRunway({ preview: memory, production: memory })).map(
        (finding) => finding.subject,
      ),
    ).toEqual(["preview", "production"]);
  });

  it("warns in dev instead of refusing", () => {
    const findings = checkEventBroker(withRunway({ dev: { queue: { driver: "memory" } } }));
    expect(findings).toEqual([
      expect.objectContaining({
        code: "outbox_broker_in_memory",
        subject: "dev",
        severity: "warning",
      }),
    ]);
  });

  it("passes a real carrier, set by the dotted key or nested under queue", () => {
    expect(checkEventBroker(withRunway({ dev: TOPIC, staging: TOPIC }))).toEqual([]);
    expect(
      checkEventBroker(
        withRunway({ production: { queue: { broker: { driver: "cloudflare_queues" } } } }),
      ),
    ).toEqual([]);
  });

  it("passes the in-process inbox publisher, which delivers on purpose", () => {
    expect(checkEventBroker(withRunway({ staging: { outbox: { publisher: "inbox" } } }))).toEqual(
      [],
    );
  });

  it("leaves test and custom environment names alone", () => {
    expect(checkEventBroker(withRunway({ test: {}, "eu-sandbox": {} }))).toEqual([]);
  });

  it("checks nothing for a service without the outbox, a package, or no runway config", () => {
    const bare: MemberIR = {
      ...BILLING_IR,
      packages: (BILLING_IR.packages ?? []).filter((name) => name !== "@stackra/outbox"),
      runwayConfig: { staging: {} },
    };
    expect(checkEventBroker(bare)).toEqual([]);
    expect(
      checkEventBroker({ ...BILLING_IR, layout: "package", runwayConfig: { staging: {} } }),
    ).toEqual([]);
    expect(checkEventBroker(withRunway(undefined))).toEqual([]);
  });
});
