/**
 * Stackra file contract:
 * Purpose: unit tests of `infiniteObserverOptionsOf` under a real `InfiniteQueryObserver`: a failed next page is retried
 *          with the same cursor per `retry` while the loaded pages stay, `retry: false` gives up at once, and
 *          `networkMode: always` fetches the first page while offline.
 * Boundary: test only; a stub transport and a fresh `QueryClient` per test; TanStack's online manager is restored
 *           after each test.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0079 (TanStack Query core); the HTTP conventions rule (cursor pagination).
 */
import { afterEach, describe, expect, it } from "@stackra/testing";
import { InfiniteQueryObserver, onlineManager, QueryClient } from "@tanstack/query-core";
import { z } from "zod";

import { NetworkMode } from "#contracts/enums/network-mode.enum";
import { TransportFailure } from "#contracts/enums/transport-failure.enum";
import { ClientTransport } from "#contracts/ports/client-transport.port";
import type { ClientRequest } from "#contracts/types/client-request.type";
import { TransportError } from "#core/errors/transport.error";
import { queryRef } from "#core/functions/query-ref.function";
import { infiniteObserverOptionsOf } from "#react/infinite-query/infinite-observer-options-of.function";

class ListInboxQuery extends queryRef("messages.inbox_message.list@1", {
  input: z.object({ cursor: z.string().exactOptional(), limit: z.number().int() }),
  output: z.object({
    items: z.array(z.string()),
    nextCursor: z.string().exactOptional(),
    hasMore: z.boolean(),
  }),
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

const first = () => Promise.resolve({ items: ["a"], nextCursor: "c2", hasMore: true });
const second = () => Promise.resolve({ items: ["b"], hasMore: false });

/** The observer of `transport` with `options`, after its first page arrived. */
async function firstPageOf(
  transport: ClientTransport,
  client: QueryClient,
  options: Parameters<typeof infiniteObserverOptionsOf<typeof ListInboxQuery>>[3],
) {
  const observer = new InfiniteQueryObserver(
    client,
    infiniteObserverOptionsOf(transport, ListInboxQuery, { limit: 1 }, options),
  );
  await new Promise<void>((resolve) => {
    const stop = observer.subscribe((result) => {
      if (!result.isSuccess) return;
      stop();
      resolve();
    });
  });
  return observer;
}

afterEach(() => {
  onlineManager.setOnline(true);
});

describe("infiniteObserverOptionsOf", () => {
  it("retries a failed next page with its cursor and keeps the loaded pages", async () => {
    const transport = new StubTransport(first, timeout, second);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const observer = await firstPageOf(transport, client, { retry: 1, retryDelay: 0 });
    const result = await observer.fetchNextPage();
    expect(result.data?.pages.flatMap((page) => page.items)).toEqual(["a", "b"]);
    expect(transport.sent.map((request) => request.input)).toEqual([
      { limit: 1 },
      { limit: 1, cursor: "c2" },
      { limit: 1, cursor: "c2" },
    ]);
  });

  it("gives up on a failed page with retry false", async () => {
    const transport = new StubTransport(first, timeout, second);
    const client = new QueryClient({ defaultOptions: { queries: { retry: 3, retryDelay: 0 } } });
    const observer = await firstPageOf(transport, client, { retry: false });
    const result = await observer.fetchNextPage();
    expect(result.isError).toBe(true);
    expect(result.data?.pages.flatMap((page) => page.items)).toEqual(["a"]);
    expect(transport.sent).toHaveLength(2);
  });

  it("fetches the first page offline with networkMode always", async () => {
    onlineManager.setOnline(false);
    const transport = new StubTransport(first);
    await firstPageOf(transport, new QueryClient(), { networkMode: NetworkMode.Always });
    expect(transport.sent).toHaveLength(1);
  });
});
