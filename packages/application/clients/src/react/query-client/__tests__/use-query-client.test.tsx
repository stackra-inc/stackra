/**
 * Stackra file contract:
 * Purpose: unit tests of `useQueryClient`: `fetch` goes through the transport once and then answers from the cache under
 *          the query's key, a refusal rejects, `invalidate` marks the query's results stale by its key or by key
 *          and input, and a generated query read with POST (a body read, STA-2942) is cached, keyed by its input and
 *          refetched like a GET read.
 * Boundary: test only; the hook's object is taken from a string render and used after it, over the client fake.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0079 (TanStack Query core).
 */
import { Container } from "@stackra/container";
import type { Token } from "@stackra/container";
import { ContainerProvider } from "@stackra/container/react";
import { isRefusal } from "@stackra/errors";
import { refusal } from "@stackra/errors/testing";
import { ServerStateCache } from "@stackra/query";
import { describe, expect, it } from "@stackra/testing";
import { QueryClient } from "@tanstack/query-core";
import { renderToString } from "react-dom/server";
import { HttpMethod } from "@stackra/contracts";
import type { Transport } from "@stackra/transport";
import { vi } from "vitest";
import { z } from "zod";

import { ClientTransport } from "#contracts/ports/client-transport.port";
import type { ClientRequest } from "#contracts/types/client-request.type";
import { httpCall } from "#core/functions/http-call.function";
import { queryRef } from "#core/functions/query-ref.function";
import { refusalRef } from "#core/functions/refusal-ref.function";
import { remoteQuery } from "#core/functions/remote-query.function";
import type { ClientQueries } from "#react/query-client/client-queries.type";
import { useQueryClient } from "#react/query-client/use-query-client";
import { ClientFake } from "#testing/client.fake";

class GetVariantByBarcodeQuery extends queryRef("catalogue.variant.get_by_barcode@1", {
  input: z.object({ barcode: z.string() }),
  output: z.object({ variantId: z.string() }),
}) {}

class VariantNotFoundError extends refusalRef("catalogue.variant_not_found") {}

/** A body read as gen writes it for a query on POST (STA-2942): a `remoteQuery`, never a `remoteAction`. */
const PreviewBookingQuery = remoteQuery("facilities.booking.preview@1", {
  input: z.object({ slots: z.array(z.object({ start: z.string(), minutes: z.number().int() })) }),
  output: z.object({ priceMinor: z.number().int() }),
  endpoint: { method: HttpMethod.Post, path: "/app/bookings/preview" },
});

/** A `ClientTransport` that sends over `httpCall` to a stand-in for `fetch`, recording each request. */
class RecordingHttpTransport extends ClientTransport {
  readonly sent: Request[] = [];

  private answers = 0;

  private readonly fetch: Transport = (request) => {
    this.sent.push(request);
    this.answers += 1;
    return Promise.resolve(Response.json({ priceMinor: 1000 * this.answers }));
  };

  send(request: ClientRequest): Promise<unknown> {
    return httpCall(request, {
      baseUrl: "https://api.acme.example",
      transport: this.fetch,
      headers: {},
    });
  }

  queue(): Promise<void> {
    return Promise.reject(new Error("a read is never queued"));
  }
}

/** Hands the hook's object to `report`. */
function Probe({ report }: { readonly report: (queries: ClientQueries) => void }) {
  report(useQueryClient());
  return null;
}

/** The hook's object for a container over `fake` and `client`. */
async function queriesOf(fake: ClientTransport, client: QueryClient): Promise<ClientQueries> {
  const cache = Object.assign(Object.create(ServerStateCache.prototype) as ServerStateCache, {
    client,
    watch: () => () => undefined,
  });
  const container = await Container.create([], {
    overrides: new Map<Token, object>([
      [ClientTransport, fake],
      [ServerStateCache, cache],
    ]),
  });
  let queries: ClientQueries | undefined;
  renderToString(
    <ContainerProvider container={container}>
      <Probe
        report={(value) => {
          queries = value;
        }}
      />
    </ContainerProvider>,
  );
  if (queries === undefined) throw new Error("the probe did not render");
  return queries;
}

describe("useQueryClient", () => {
  it("fetches through the transport, then answers from the cache", async () => {
    const fake = new ClientFake();
    fake.on(GetVariantByBarcodeQuery).returns({ variantId: "var_1" });
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    const queries = await queriesOf(fake, client);
    expect(await queries.fetch(GetVariantByBarcodeQuery, { barcode: "62810" })).toEqual({
      variantId: "var_1",
    });
    await queries.fetch(GetVariantByBarcodeQuery, { barcode: "62810" });
    expect(fake.called(GetVariantByBarcodeQuery)).toEqual([{ barcode: "62810" }]);
    expect(
      client.getQueryData(["catalogue.variant.get_by_barcode@1", { barcode: "62810" }]),
    ).toEqual({ variantId: "var_1" });
  });

  it("rejects with the producer's refusal", async () => {
    const fake = new ClientFake();
    fake.on(GetVariantByBarcodeQuery).throws(refusal(VariantNotFoundError));
    const queries = await queriesOf(
      fake,
      new QueryClient({ defaultOptions: { queries: { retry: false } } }),
    );
    await expect(queries.fetch(GetVariantByBarcodeQuery, { barcode: "0" })).rejects.toSatisfy(
      (error) => isRefusal(error, VariantNotFoundError),
    );
  });

  it("invalidates by the query's key, or by key and input", async () => {
    const client = new QueryClient();
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const queries = await queriesOf(new ClientFake(), client);
    await queries.invalidate(GetVariantByBarcodeQuery);
    await queries.invalidate(GetVariantByBarcodeQuery, { barcode: "62810" });
    expect(invalidate.mock.calls.map(([filters]) => filters?.queryKey)).toEqual([
      ["catalogue.variant.get_by_barcode@1"],
      ["catalogue.variant.get_by_barcode@1", { barcode: "62810" }],
    ]);
  });

  it("caches a query read with POST under its key and input, and refetches it once invalidated (STA-2942)", async () => {
    const transport = new RecordingHttpTransport();
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    const queries = await queriesOf(transport, client);
    const twoSlots = {
      slots: [
        { start: "2026-12-01T16:00", minutes: 60 },
        { start: "2026-12-08T16:00", minutes: 60 },
      ],
    };
    expect(await queries.fetch(PreviewBookingQuery, twoSlots)).toEqual({ priceMinor: 1000 });
    expect(await queries.fetch(PreviewBookingQuery, twoSlots)).toEqual({ priceMinor: 1000 });
    expect(transport.sent).toHaveLength(1);
    expect(transport.sent[0]?.method).toBe("POST");
    expect(new URL(transport.sent[0]?.url ?? "").search).toBe("");
    expect(await transport.sent[0]?.clone().json()).toEqual(twoSlots);
    expect(client.getQueryData(["facilities.booking.preview@1", twoSlots])).toEqual({
      priceMinor: 1000,
    });

    // Another body is another cache entry; invalidating the cached one refetches it.
    expect(await queries.fetch(PreviewBookingQuery, { slots: [] })).toEqual({ priceMinor: 2000 });
    await queries.invalidate(PreviewBookingQuery, twoSlots);
    expect(await queries.fetch(PreviewBookingQuery, twoSlots)).toEqual({ priceMinor: 3000 });
    expect(transport.sent).toHaveLength(3);
  });
});
