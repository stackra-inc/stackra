/**
 * Stackra file contract:
 * Purpose: unit and type tests of `useLazyQuery`: rendering sends nothing, `fetch(input)` sends the query and resolves
 *          its answer, a refusal rejects `fetch`, and the input and answer are typed by the query.
 * Boundary: test only; the hook's result is taken from a string render (no effects) and `fetch` is called after it,
 *           over the client fake and a stand-in cache.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0079 (TanStack Query core); ADR 0260 (decision 4).
 */
import { Container } from "@stackra/container";
import type { Token } from "@stackra/container";
import { ContainerProvider } from "@stackra/container/react";
import { isRefusal } from "@stackra/errors";
import { refusal } from "@stackra/errors/testing";
import { ServerStateCache } from "@stackra/query";
import { describe, expect, expectTypeOf, it } from "@stackra/testing";
import { QueryClient } from "@tanstack/query-core";
import { renderToString } from "react-dom/server";
import { z } from "zod";

import { ClientTransport } from "#contracts/ports/client-transport.port";
import { queryRef } from "#core/functions/query-ref.function";
import { refusalRef } from "#core/functions/refusal-ref.function";
import { useLazyQuery } from "#react/lazy-query/use-lazy-query";
import type { UseLazyQueryResult } from "#react/lazy-query/use-lazy-query-result.type";
import { ClientFake } from "#testing/client.fake";

class FindVoucherQuery extends queryRef("commerce.voucher.find@1", {
  input: z.object({ code: z.string() }),
  output: z.object({ percent: z.number().int() }),
}) {}

class VoucherExpiredError extends refusalRef("commerce.voucher_expired") {}

type Lookup = UseLazyQueryResult<{ code: string }, { percent: number }>;

/** Hands the hook's result to `report`. */
function Probe({ report }: { readonly report: (result: Lookup) => void }) {
  report(useLazyQuery(FindVoucherQuery));
  return null;
}

/** The hook's result under a container over `fake`. */
async function lookupOf(fake: ClientFake): Promise<Lookup> {
  const cache = Object.assign(Object.create(ServerStateCache.prototype) as ServerStateCache, {
    client: new QueryClient(),
    watch: () => () => undefined,
  });
  const container = await Container.create([], {
    overrides: new Map<Token, object>([
      [ClientTransport, fake],
      [ServerStateCache, cache],
    ]),
  });
  let result: Lookup | undefined;
  renderToString(
    <ContainerProvider container={container}>
      <Probe
        report={(value) => {
          result = value;
        }}
      />
    </ContainerProvider>,
  );
  if (result === undefined) throw new Error("the probe did not render");
  return result;
}

describe("useLazyQuery", () => {
  it("sends nothing on render and starts idle", async () => {
    const fake = new ClientFake();
    const lookup = await lookupOf(fake);
    expect(fake.called(FindVoucherQuery)).toEqual([]);
    expect(lookup.data).toBeUndefined();
    expect(lookup.error).toBeNull();
    expect(lookup.isFetching).toBe(false);
  });

  it("fetches on a press and resolves the answer", async () => {
    const fake = new ClientFake();
    fake.on(FindVoucherQuery).returns({ percent: 10 });
    const lookup = await lookupOf(fake);
    expect(await lookup.fetch({ code: "SPRING" })).toEqual({ percent: 10 });
    expect(fake.called(FindVoucherQuery)).toEqual([{ code: "SPRING" }]);
  });

  it("rejects a press with the producer's refusal", async () => {
    const fake = new ClientFake();
    fake.on(FindVoucherQuery).throws(refusal(VoucherExpiredError));
    const lookup = await lookupOf(fake);
    await expect(lookup.fetch({ code: "OLD" })).rejects.toSatisfy((error) =>
      isRefusal(error, VoucherExpiredError),
    );
  });

  it("types the input and the answer by the query", () => {
    expectTypeOf<ReturnType<typeof useLazyQuery<typeof FindVoucherQuery>>["fetch"]>()
      .parameter(0)
      .toEqualTypeOf<{ code: string }>();
    expectTypeOf<ReturnType<typeof useLazyQuery<typeof FindVoucherQuery>>["data"]>().toEqualTypeOf<
      { percent: number } | undefined
    >();
  });
});
