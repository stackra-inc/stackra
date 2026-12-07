/**
 * Stackra file contract:
 * Purpose: unit tests of `startDevCrons`: a firing asks the local Worker's scheduled route for each expression due in
 *          that minute (encoded), skips the ones not due, reports an unreadable expression and a failed firing once
 *          each, and `stop()` ends it.
 * Boundary: test only; the clock and the request are injected, so no timer fires and no socket opens.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 4); STA-3294 (Q10).
 */
import { describe, expect, it } from "@stackra/testing";

import { startDevCrons } from "#node/dev-worker/functions/start-dev-crons.function";
import { captureIo } from "#node/functions/capture-io.function";

/** Monday 2026-12-07 10:15 UTC. */
const AT = new Date("2026-12-07T10:15:00Z");

describe("startDevCrons", () => {
  it("fires each due expression on the scheduled route", async () => {
    const { io } = captureIo();
    const urls: string[] = [];
    const crons = startDevCrons({
      crons: ["* * * * *", "0 3 * * *"],
      origin: "http://127.0.0.1:4000",
      io,
      now: () => AT,
      fetch: async (url) => {
        urls.push(url);
        return { ok: true, status: 200 };
      },
    });
    await crons.fire();
    crons.stop();
    expect(urls).toEqual(["http://127.0.0.1:4000/__scheduled?cron=*%20*%20*%20*%20*"]);
  });

  it("reports an unreadable expression and a failing firing once each", async () => {
    const { io, output } = captureIo();
    const crons = startDevCrons({
      crons: ["* * * * *", "0 0 L * *"],
      origin: "http://127.0.0.1:4000",
      io,
      now: () => AT,
      fetch: async () => ({ ok: false, status: 500 }),
    });
    await crons.fire();
    await crons.fire();
    crons.stop();
    expect(output().match(/cannot read the Cron Trigger "0 0 L \* \*"/g)).toHaveLength(1);
    expect(output().match(/"\* \* \* \* \*" did not run: answered 500/g)).toHaveLength(1);
  });
});
