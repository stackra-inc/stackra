/**
 * Stackra file contract:
 * Purpose: unit and type tests of `queryObserverOptionsOf` and `fetchPolicyOf`, run under a real `QueryObserver`:
 *          `initialData` is written to the cache and renders without a fetch, `networkMode: always` fetches while
 *          offline where the default pauses, `retry` and `retryDelay` retry a failed read, and `initialData` is
 *          typed by the query's output. A read addressed by two arguments (a route param and a filter) keys and sends
 *          both, sends nothing while the param is missing and fetches as soon as it arrives, and the caller's
 *          `enabled: false` still wins; `UseQueryInput` lets only a route param be `null`, on a ref whose route is a
 *          literal, a generated (`remoteShape`) ref included.
 * Boundary: test only; a stub transport and a fresh `QueryClient` per test; TanStack's online manager is restored
 *           after each test.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0079 (TanStack Query core); ADR 0260 (decision 4, amendment of 2026-11-30).
 */
import { HttpMethod } from "@stackra/contracts";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { onlineManager, QueryClient, QueryObserver } from "@tanstack/query-core";
import { z } from "zod";

import { NetworkMode } from "#contracts/enums/network-mode.enum";
import { TransportFailure } from "#contracts/enums/transport-failure.enum";
import { ClientTransport } from "#contracts/ports/client-transport.port";
import type { ClientRequest } from "#contracts/types/client-request.type";
import { TransportError } from "#core/errors/transport.error";
import { queryRef } from "#core/functions/query-ref.function";
import { remoteQuery } from "#core/functions/remote-query.function";
import { remoteShape } from "#core/functions/remote-shape.function";
import type { UseQueryInput } from "#core/types/use-query-input.type";
import { fetchPolicyOf } from "#react/query/fetch-policy-of.function";
import { queryObserverOptionsOf } from "#react/query/query-observer-options-of.function";
import { ClientFake } from "#testing/client.fake";

class GetConfigQuery extends queryRef("config.config.get@1", {
  input: z.object({ app: z.string() }),
  output: z.object({ theme: z.string() }),
}) {}

/** A transport that answers the n-th call with `answers[n]` (the last one after that) and records each call. */
class StubTransport extends ClientTransport {
  readonly sent: ClientRequest[] = [];

  private readonly answers: readonly (() => Promise<unknown>)[];

  constructor(...answers: readonly (() => Promise<unknown>)[]) {
    super();
    this.answers = answers;
  }

  send(request: ClientRequest): Promise<unknown> {
    this.sent.push(request);
    const answer = this.answers[Math.min(this.sent.length, this.answers.length) - 1];
    return answer === undefined ? Promise.resolve(undefined) : answer();
  }

  queue(): Promise<void> {
    return Promise.resolve();
  }
}

const timeout = () => Promise.reject(TransportError.create({ reason: TransportFailure.Timeout }));

/** Subscribes an observer of `options` until `done` says the result is final, then returns that result. */
async function settle(
  client: QueryClient,
  options: ReturnType<typeof queryObserverOptionsOf<typeof GetConfigQuery>>,
  done: (result: ReturnType<QueryObserver<{ theme: string }>["getCurrentResult"]>) => boolean,
) {
  const observer = new QueryObserver(client, options);
  return new Promise<ReturnType<typeof observer.getCurrentResult>>((resolve) => {
    const stop = observer.subscribe((result) => {
      if (!done(result)) return;
      stop();
      resolve(result);
    });
  });
}

afterEach(() => {
  onlineManager.setOnline(true);
});

describe("fetchPolicyOf", () => {
  it("maps each network mode and leaves unset options out", () => {
    expect(fetchPolicyOf({})).toEqual({});
    expect(fetchPolicyOf({ networkMode: NetworkMode.OfflineFirst })).toEqual({
      networkMode: "offlineFirst",
    });
    expect(fetchPolicyOf({ networkMode: NetworkMode.Always, retry: 2, retryDelay: 5 })).toEqual({
      networkMode: "always",
      retry: 2,
      retryDelay: 5,
    });
  });
});

describe("queryObserverOptionsOf", () => {
  it("starts from initialData without fetching while it is fresh", () => {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000 } } });
    const transport = new StubTransport(() => Promise.resolve({ theme: "fresh" }));
    const options = queryObserverOptionsOf(
      transport,
      GetConfigQuery,
      { app: "console" },
      { initialData: { theme: "kept" }, initialDataUpdatedAt: Date.now() },
    );
    const observer = new QueryObserver(client, options);
    expect(observer.getOptimisticResult(client.defaultQueryOptions(options)).data).toEqual({
      theme: "kept",
    });
    const stop = observer.subscribe(() => undefined);
    stop();
    expect(transport.sent).toEqual([]);
    expect(client.getQueryData(["config.config.get@1", { app: "console" }])).toEqual({
      theme: "kept",
    });
  });

  it("dates initialData by initialDataUpdatedAt, so an old copy is refetched", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000 } } });
    const transport = new StubTransport(() => Promise.resolve({ theme: "fresh" }));
    const options = queryObserverOptionsOf(
      transport,
      GetConfigQuery,
      { app: "console" },
      { initialData: () => ({ theme: "kept" }), initialDataUpdatedAt: Date.now() - 120_000 },
    );
    const result = await settle(client, options, (r) => r.data?.theme === "fresh");
    expect(result.data).toEqual({ theme: "fresh" });
    expect(transport.sent).toHaveLength(1);
  });

  it("pauses offline by default and fetches anyway with networkMode always", async () => {
    onlineManager.setOnline(false);
    const paused = new StubTransport(() => Promise.resolve({ theme: "dark" }));
    const client = new QueryClient();
    const observer = new QueryObserver(
      client,
      queryObserverOptionsOf(paused, GetConfigQuery, { app: "console" }, {}),
    );
    const stop = observer.subscribe(() => undefined);
    await new Promise((resolve) => {
      setTimeout(resolve, 10);
    });
    expect(observer.getCurrentResult().fetchStatus).toBe("paused");
    expect(paused.sent).toEqual([]);
    stop();
    const always = new StubTransport(() => Promise.resolve({ theme: "dark" }));
    const result = await settle(
      new QueryClient(),
      queryObserverOptionsOf(
        always,
        GetConfigQuery,
        { app: "console" },
        { networkMode: NetworkMode.Always },
      ),
      (r) => r.isSuccess,
    );
    expect(result.data).toEqual({ theme: "dark" });
    expect(always.sent).toHaveLength(1);
  });

  it("retries a failed read as often as retry says", async () => {
    const transport = new StubTransport(timeout, timeout, () => Promise.resolve({ theme: "dark" }));
    const result = await settle(
      new QueryClient({ defaultOptions: { queries: { retry: false } } }),
      queryObserverOptionsOf(
        transport,
        GetConfigQuery,
        { app: "console" },
        { retry: 2, retryDelay: 0 },
      ),
      (r) => r.isSuccess || r.isError,
    );
    expect(result.data).toEqual({ theme: "dark" });
    expect(transport.sent).toHaveLength(3);
  });

  it("does not retry with retry false, whatever the cache's default", async () => {
    const transport = new StubTransport(timeout, () => Promise.resolve({ theme: "dark" }));
    const result = await settle(
      new QueryClient({ defaultOptions: { queries: { retry: 3, retryDelay: 0 } } }),
      queryObserverOptionsOf(transport, GetConfigQuery, { app: "console" }, { retry: false }),
      (r) => r.isSuccess || r.isError,
    );
    expect(result.isError).toBe(true);
    expect(transport.sent).toHaveLength(1);
  });

  it("types initialData by the query's output", () => {
    const transport = new StubTransport();
    queryObserverOptionsOf(
      transport,
      GetConfigQuery,
      { app: "console" },
      {
        // @ts-expect-error a number is not the query's output
        initialData: 3,
      },
    );
    queryObserverOptionsOf(
      transport,
      GetConfigQuery,
      { app: "console" },
      {
        initialData: () => undefined,
      },
    );
  });
});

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
async function flush(): Promise<void> {
  for (let turn = 0; turn < 5; turn += 1) await Promise.resolve();
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });
}

describe("queryObserverOptionsOf route params", () => {
  it("keys and sends both arguments of a read addressed by two", async () => {
    const fake = new ClientFake();
    fake.on(AthleteAttendanceQuery).returns({ attended: 9 });
    const input = { athleteId: "ath_1", filters };
    const options = queryObserverOptionsOf(fake, AthleteAttendanceQuery, input, {});
    expect(options.queryKey).toEqual(["reports.athlete.attendance@1", input]);
    const observer = new QueryObserver(new QueryClient(), options);
    const stop = observer.subscribe(() => undefined);
    await flush();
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
      queryObserverOptionsOf(fake, AthleteAttendanceQuery, { athleteId: null, filters }, {}),
    );
    const stop = observer.subscribe(() => undefined);
    await flush();
    expect(fake.called(AthleteAttendanceQuery)).toEqual([]);
    expect(observer.getCurrentResult().isPending).toBe(true);
    expect(observer.getCurrentResult().fetchStatus).toBe("idle");

    observer.setOptions(
      queryObserverOptionsOf(fake, AthleteAttendanceQuery, { athleteId: "ath_2", filters }, {}),
    );
    await flush();
    stop();
    expect(fake.called(AthleteAttendanceQuery)).toEqual([{ athleteId: "ath_2", filters }]);
    expect(observer.getCurrentResult().data).toEqual({ attended: 4 });
  });

  it("keeps the caller's enabled: false once every param is there", async () => {
    const fake = new ClientFake();
    fake.on(AthleteAttendanceQuery).returns({ attended: 1 });
    const observer = new QueryObserver(
      new QueryClient(),
      queryObserverOptionsOf(
        fake,
        AthleteAttendanceQuery,
        { athleteId: "ath_1", filters },
        { enabled: false },
      ),
    );
    const stop = observer.subscribe(() => undefined);
    await flush();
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
    const waiting = queryObserverOptionsOf(fake, ChannelStatsQuery, generated, {});
    expect(waiting.enabled).toBe(false);
    const input = { channelId: "chn_1", filters };
    const ready = queryObserverOptionsOf(fake, ChannelStatsQuery, input, {});
    expect(ready.enabled).toBe(true);
    expect(ready.queryKey).toEqual(["channels.channels.stats@1", input]);
  });
});
