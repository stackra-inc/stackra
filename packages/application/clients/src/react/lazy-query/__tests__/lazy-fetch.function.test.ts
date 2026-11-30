/**
 * Stackra file contract:
 * Purpose: unit tests of `lazyFetch`: a press fetches and caches under `[Query.key, input]`, every press fetches again
 *          unless `reuseCached` reuses a fresh answer, concurrent presses of one input share one request, nothing is
 *          retried unless `retry` says so, and `networkMode: always` fetches while offline.
 * Boundary: test only; a stub transport and a fresh `QueryClient` per test; TanStack's online manager is restored
 *           after each test.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0079 (TanStack Query core).
 */
import { afterEach, describe, expect, it } from "@stackra/testing";
import { onlineManager, QueryClient } from "@tanstack/query-core";
import { z } from "zod";

import { NetworkMode } from "#contracts/enums/network-mode.enum";
import { TransportFailure } from "#contracts/enums/transport-failure.enum";
import { ClientTransport } from "#contracts/ports/client-transport.port";
import type { ClientRequest } from "#contracts/types/client-request.type";
import { TransportError } from "#core/errors/transport.error";
import { queryRef } from "#core/functions/query-ref.function";
import { lazyFetch } from "#react/lazy-query/lazy-fetch.function";

class FindVoucherQuery extends queryRef("commerce.voucher.find@1", {
  input: z.object({ code: z.string() }),
  output: z.object({ percent: z.number().int() }),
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

const found = () => Promise.resolve({ percent: 10 });

/** A client whose answers stay fresh for a minute and are never retried by default. */
const freshClient = () =>
  new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, retry: false } } });

/** A client built like `ServerStateCache`, whose `QueryConfig` defaults `retry` to 3. */
const retryingClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: 3, retryDelay: 0 } } });

afterEach(() => {
  onlineManager.setOnline(true);
});

describe("lazyFetch", () => {
  it("fetches on a press and caches the answer under [key, input]", async () => {
    const transport = new StubTransport(found);
    const client = freshClient();
    expect(await lazyFetch({ transport, client }, FindVoucherQuery, { code: "A" }, {})).toEqual({
      percent: 10,
    });
    expect(client.getQueryData(["commerce.voucher.find@1", { code: "A" }])).toEqual({
      percent: 10,
    });
  });

  it("fetches again on every press unless reuseCached", async () => {
    const transport = new StubTransport(found);
    const client = freshClient();
    await lazyFetch({ transport, client }, FindVoucherQuery, { code: "A" }, {});
    await lazyFetch({ transport, client }, FindVoucherQuery, { code: "A" }, {});
    expect(transport.sent).toHaveLength(2);
    await lazyFetch({ transport, client }, FindVoucherQuery, { code: "A" }, { reuseCached: true });
    expect(transport.sent).toHaveLength(2);
  });

  it("shares one request between concurrent presses of one input", async () => {
    const transport = new StubTransport(found);
    const client = freshClient();
    await Promise.all([
      lazyFetch({ transport, client }, FindVoucherQuery, { code: "A" }, {}),
      lazyFetch({ transport, client }, FindVoucherQuery, { code: "A" }, {}),
    ]);
    expect(transport.sent).toHaveLength(1);
  });

  it("retries only when retry says so, even when the cache retries by default", async () => {
    const once = new StubTransport(timeout, found);
    await expect(
      lazyFetch({ transport: once, client: retryingClient() }, FindVoucherQuery, { code: "A" }, {}),
    ).rejects.toSatisfy((error) => error instanceof TransportError);
    expect(once.sent).toHaveLength(1);
    const retried = new StubTransport(timeout, found);
    expect(
      await lazyFetch(
        { transport: retried, client: retryingClient() },
        FindVoucherQuery,
        { code: "A" },
        { retry: 1, retryDelay: 0 },
      ),
    ).toEqual({ percent: 10 });
    expect(retried.sent).toHaveLength(2);
  });

  it("fetches while offline with networkMode always", async () => {
    onlineManager.setOnline(false);
    const transport = new StubTransport(found);
    expect(
      await lazyFetch(
        { transport, client: new QueryClient() },
        FindVoucherQuery,
        { code: "A" },
        { networkMode: NetworkMode.Always },
      ),
    ).toEqual({ percent: 10 });
  });
});
