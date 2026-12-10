/**
 * Stackra file contract:
 * Purpose: unit tests of `sentryEnvelope`: three newline-separated JSON lines (envelope header, item header, event);
 *          the event carries the error's name, message and frames innermost last, the tags, environment and release
 *          only when set, a refusal's code, the call's correlation id as `correlation_id`, only the type of a thrown
 *          non-Error, a message with its secret shapes masked (STA-1588), and the tenant tag and the trace context
 *          (STA-3949); the cause chain as chained exception values, the reported error last, and the fingerprint from a
 *          refusal's code or an error's string `code` (STA-3953).
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0184 (decisions 5 and 6); ADR 0147 (decision 1); ADR 0232 (amendment
 *                     of 2026-12-09: cause chain and fingerprint).
 */
import { describe, expect, it } from "@stackra/testing";

import { ForbiddenError } from "#core/errors/forbidden.error";
import { sentryEnvelope } from "#core/functions/sentry-envelope.function";

const REPORT = {
  eventId: "0123456789abcdef0123456789abcdef",
  at: new Date("2026-10-25T09:00:00.000Z"),
  dsn: "https://pub@o1.ingest.example.test/42",
  environment: "",
  release: "",
};

/** The three lines, parsed. */
function lines(body: string): readonly Record<string, unknown>[] {
  return body.split("\n").map((line) => JSON.parse(line) as Record<string, unknown>);
}

describe("sentryEnvelope", () => {
  it("writes the envelope header, the item header and the event", () => {
    const error = new TypeError("bad thing");
    error.stack = [
      "TypeError: bad thing",
      "    at inner (/srv/app/a.js:10:5)",
      "    at /srv/app/b.js:20:7",
      "outer@https://app.test/c.js:30:9",
    ].join("\n");
    const [header, item, event] = lines(sentryEnvelope(error, REPORT));
    expect(header).toEqual({
      event_id: REPORT.eventId,
      sent_at: "2026-10-25T09:00:00.000Z",
      dsn: REPORT.dsn,
    });
    expect(item).toEqual({ type: "event" });
    expect(event).toMatchObject({
      event_id: REPORT.eventId,
      timestamp: REPORT.at.getTime() / 1000,
      platform: "javascript",
      level: "error",
      exception: {
        values: [
          {
            type: "TypeError",
            value: "bad thing",
            stacktrace: {
              frames: [
                { function: "outer", filename: "https://app.test/c.js", lineno: 30, colno: 9 },
                { filename: "/srv/app/b.js", lineno: 20, colno: 7 },
                { function: "inner", filename: "/srv/app/a.js", lineno: 10, colno: 5 },
              ],
            },
          },
        ],
      },
    });
    expect(event).not.toHaveProperty("environment");
    expect(event).not.toHaveProperty("release");
    expect(event).not.toHaveProperty("tags");
  });

  it("tags a refusal with its code and adds the environment and release", () => {
    const [, , event] = lines(
      sentryEnvelope(ForbiddenError.create(), {
        ...REPORT,
        environment: "production",
        release: "1.2.3",
      }),
    );
    expect(event).toMatchObject({
      environment: "production",
      release: "1.2.3",
      tags: { code: "forbidden" },
    });
  });

  it("tags the event with the correlation id its call answered with", () => {
    const [, , plain] = lines(
      sentryEnvelope(new Error("boom"), { ...REPORT, correlationId: "req-7f3a" }),
    );
    expect(plain).toMatchObject({ tags: { correlation_id: "req-7f3a" } });
    const [, , refusal] = lines(
      sentryEnvelope(ForbiddenError.create(), { ...REPORT, correlationId: "req-7f3a" }),
    );
    expect(refusal).toMatchObject({ tags: { code: "forbidden", correlation_id: "req-7f3a" } });
  });

  it("carries the tenant as a tag and the trace and span as the trace context", () => {
    const traceId = "4bf92f3577b34da6a3ce929d0e0e4736";
    const [, , event] = lines(
      sentryEnvelope(new Error("boom"), {
        ...REPORT,
        traceId,
        spanId: "00f067aa0ba902b7",
        scopeId: "scp_a",
      }),
    );
    expect(event).toMatchObject({
      tags: { scope_id: "scp_a" },
      contexts: { trace: { trace_id: traceId, span_id: "00f067aa0ba902b7" } },
    });
    const [, , bare] = lines(sentryEnvelope(new Error("boom"), { ...REPORT, traceId }));
    expect(bare).not.toHaveProperty("contexts");
  });

  it("masks secret shapes in the message before it leaves", () => {
    const token = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1c3JfMSJ9.c2lnbmF0dXJl";
    const error = new Error(
      `fetch https://admin:hunter2@db.example.test failed with Bearer ${token} and sk_live_abcdefgh1234`,
    );
    const [, , event] = lines(sentryEnvelope(error, REPORT));
    const sent = JSON.stringify(event);
    for (const secret of ["hunter2", token, "sk_live_abcdefgh1234"])
      expect(sent).not.toContain(secret);
    expect(event).toMatchObject({
      exception: { values: [{ type: "Error", value: expect.stringContaining("[redacted]") }] },
    });
  });

  it("reports only the type of a thrown non-Error", () => {
    const [, , event] = lines(sentryEnvelope({ secret: "canary-value" }, REPORT));
    expect(JSON.stringify(event)).not.toContain("canary-value");
    expect(event).toMatchObject({
      exception: { values: [{ type: "object", value: "a thrown object" }] },
    });
  });

  it("sends the cause chain, the reported error last and each cause linked to the one it caused", () => {
    const root = new Error("connection refused");
    const middle = new TypeError("query failed", { cause: root });
    const top = new Error("order not saved", { cause: middle });
    const [, , event] = lines(sentryEnvelope(top, REPORT));
    const values = (event as { exception: { values: Record<string, unknown>[] } }).exception.values;
    expect(values.map((value) => value["value"])).toEqual([
      "connection refused",
      "query failed",
      "order not saved",
    ]);
    expect(values.map((value) => value["mechanism"])).toEqual([
      { type: "chained", source: "cause", exception_id: 2, parent_id: 1 },
      { type: "chained", source: "cause", exception_id: 1, parent_id: 0 },
      { type: "generic", exception_id: 0 },
    ]);
  });

  it("stops a cause cycle and caps the chain", () => {
    const first = new Error("first");
    const second = new Error("second", { cause: first });
    first.cause = second;
    const [, , cycle] = lines(sentryEnvelope(first, REPORT));
    expect((cycle as { exception: { values: unknown[] } }).exception.values).toHaveLength(2);
    let deep: Error = new Error("e0");
    for (let index = 1; index < 9; index += 1) deep = new Error(`e${index}`, { cause: deep });
    const [, , capped] = lines(sentryEnvelope(deep, REPORT));
    expect((capped as { exception: { values: unknown[] } }).exception.values).toHaveLength(5);
  });

  it("fingerprints a refusal by its code and splits an error by its string code", () => {
    const [, , refusal] = lines(sentryEnvelope(ForbiddenError.create(), REPORT));
    expect(refusal).toMatchObject({ fingerprint: ["forbidden"] });
    const refused = Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" });
    const [, , coded] = lines(sentryEnvelope(refused, REPORT));
    expect(coded).toMatchObject({ fingerprint: ["{{ default }}", "ECONNREFUSED"] });
    const [, , plain] = lines(sentryEnvelope(new Error("boom"), REPORT));
    expect(plain).not.toHaveProperty("fingerprint");
  });
});
