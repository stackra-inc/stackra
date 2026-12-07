/**
 * Stackra file contract:
 * Purpose: unit tests of `queryObserverOptions` under a real TanStack observer: a read addressed by two arguments (a
 *          route param and a filter) keys and sends both, sends nothing while the param is missing and fetches as soon
 *          as it arrives, and the caller's `enabled: false` still wins. Also pins `UseQueryInput`: only a route param
 *          may be `null` for now, a ref without a literal route takes its plain input, and a ref written exactly as gen
 *          writes it (a `remoteShape` input, the app-clients golden) gets the same.
 * Boundary: test only; the transport is the client fake, so nothing reaches a network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0079 (TanStack Query core); ADR 0260 (decision 4, amendment of 2026-11-30).
 */
import { HttpMethod } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";
import { QueryClient, QueryObserver } from "@tanstack/query-core";
import { z } from "zod";

import { queryRef } from "#core/functions/query-ref.function";
import { remoteQuery } from "#core/functions/remote-query.function";
import { remoteShape } from "#core/functions/remote-shape.function";
import type { UseQueryInput } from "#core/types/use-query-input.type";
import { queryObserverOptions } from "#react/query/query-observer-options.function";
import { ClientFake } from "#testing/client.fake";

/** As gen writes it: the route path is a literal, so the ref's type knows `:athleteId`. */
const AthleteAttendanceQuery = remoteQuery("reports.athlete.attendance@1", {
  input: z.object({
    athleteId: z.string(),
    filters: z.object({ from: z.string(), to: z.string().optional() }),
  }),
  output: z.object({ attended: z.number().int() }),
  endpoint: { method: HttpMethod.Get, path: "/app/athletes/:athleteId/attendance" },
});

class KpisQuery extends queryRef("orders.order.kpis@1", {
  input: z.object({ range: z.string() }),
  output: z.object({ orders: z.number().int() }),
}) {}

// Exactly as gen writes the app-clients golden's `#stackra/clients/channels`.
const ChannelStatsInput$ = z.object({
  channelId: z.string(),
  filters: z.object({ from: z.string(), to: z.string().optional() }),
});
class ChannelStatsInput extends remoteShape("channels.ChannelStatsInput", ChannelStatsInput$) {}
const ChannelStatsQuery = remoteQuery("channels.channels.stats@1", {
  input: ChannelStatsInput,
  output: z.object({ status: z.string() }),
  endpoint: { method: HttpMethod.Get, path: "/app/channels/:channelId/stats" },
});

const filters = { from: "2026-09-01" };

/** Lets TanStack's scheduled work (the fetch, its notifications) run. */
async function settle(): Promise<void> {
  for (let turn = 0; turn < 5; turn += 1) await Promise.resolve();
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });
}

describe("queryObserverOptions", () => {
  it("keys and sends both arguments of a read addressed by two", async () => {
    const fake = new ClientFake();
    fake.on(AthleteAttendanceQuery).returns({ attended: 9 });
    const input = { athleteId: "ath_1", filters };
    const options = queryObserverOptions(AthleteAttendanceQuery, input, {}, fake);
    expect(options.queryKey).toEqual(["reports.athlete.attendance@1", input]);
    const observer = new QueryObserver(new QueryClient(), options);
    const stop = observer.subscribe(() => undefined);
    await settle();
    stop();
    expect(fake.called(AthleteAttendanceQuery)).toEqual([input]);
    expect(observer.getCurrentResult().data).toEqual({ attended: 9 });
  });

  it("sends nothing while a route param is missing, then fetches when it arrives", async () => {
    const fake = new ClientFake();
    fake.on(AthleteAttendanceQuery).returns({ attended: 4 });
    const client = new QueryClient();
    const observer = new QueryObserver(
      client,
      queryObserverOptions(AthleteAttendanceQuery, { athleteId: null, filters }, {}, fake),
    );
    const stop = observer.subscribe(() => undefined);
    await settle();
    expect(fake.called(AthleteAttendanceQuery)).toEqual([]);
    expect(observer.getCurrentResult().isPending).toBe(true);
    expect(observer.getCurrentResult().fetchStatus).toBe("idle");

    observer.setOptions(
      queryObserverOptions(AthleteAttendanceQuery, { athleteId: "ath_2", filters }, {}, fake),
    );
    await settle();
    stop();
    expect(fake.called(AthleteAttendanceQuery)).toEqual([{ athleteId: "ath_2", filters }]);
    expect(observer.getCurrentResult().data).toEqual({ attended: 4 });
  });

  it("keeps the caller's enabled: false once every param is there", async () => {
    const fake = new ClientFake();
    fake.on(AthleteAttendanceQuery).returns({ attended: 1 });
    const observer = new QueryObserver(
      new QueryClient(),
      queryObserverOptions(
        AthleteAttendanceQuery,
        { athleteId: "ath_1", filters },
        { enabled: false },
        fake,
      ),
    );
    const stop = observer.subscribe(() => undefined);
    await settle();
    stop();
    expect(fake.called(AthleteAttendanceQuery)).toEqual([]);
  });

  it("lets only a route param wait, and only on a ref whose route is a literal", () => {
    const waiting: UseQueryInput<typeof AthleteAttendanceQuery> = { athleteId: null, filters };
    const filterless: UseQueryInput<typeof AthleteAttendanceQuery> = {
      athleteId: "ath_1",
      // @ts-expect-error -- a filter is not a route param, so it cannot wait
      filters: null,
    };
    // @ts-expect-error -- the param is still named, even while it waits
    const unnamed: UseQueryInput<typeof AthleteAttendanceQuery> = { filters };
    // @ts-expect-error -- a query without a literal route takes its plain input
    const plain: UseQueryInput<typeof KpisQuery> = { range: null };
    expect([waiting, filterless, unnamed, plain]).toHaveLength(4);
  });

  it("gives a generated client's query the same two arguments and the same wait", async () => {
    const generated: UseQueryInput<typeof ChannelStatsQuery> = { channelId: null, filters };
    const untyped: UseQueryInput<typeof ChannelStatsQuery> = {
      channelId: "chn_1",
      // @ts-expect-error -- the generated filters argument is typed, not free-form
      filters: { from: 1 },
    };
    expect(untyped).toBeDefined();
    const fake = new ClientFake();
    fake.on(ChannelStatsQuery).returns({ status: "live" });
    const waiting = queryObserverOptions(ChannelStatsQuery, generated, {}, fake);
    expect(waiting.enabled).toBe(false);
    const input = { channelId: "chn_1", filters };
    const ready = queryObserverOptions(ChannelStatsQuery, input, {}, fake);
    expect(ready.enabled).toBe(true);
    expect(ready.queryKey).toEqual(["channels.channels.stats@1", input]);
  });
});
