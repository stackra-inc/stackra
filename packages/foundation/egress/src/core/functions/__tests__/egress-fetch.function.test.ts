/**
 * Stackra file contract:
 * Purpose: unit tests of `egressFetch`: a refused URL is never connected to; the checked address is handed to
 *          `connect`; a 3xx is returned as it came when no redirect is allowed; allowed redirects are followed by hand
 *          and every hop is checked again (a hop to a name that resolves to 10.0.0.1 is refused), a 303 becomes a GET
 *          without a body, a 307 replays the body, credentials are dropped when the origin changes, and the chain stops
 *          at `maxRedirects`.
 * Boundary: test only; a fake runtime answers DNS and a recording `connect` answers the requests.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0546 (decisions 1 to 3).
 */
import { isRefusal } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";

import { EgressRefusedError } from "#core/errors/egress-refused.error";
import { egressFetch } from "#core/functions/egress-fetch.function";
import type { EgressAddress } from "#core/types/egress-address.type";
import { fakeEgressRuntime } from "#testing/fakes/egress-runtime.fake";

/** DNS as the tests see it. */
const DNS = {
  "a.acme.example": ["93.184.215.14"],
  "b.acme.example": ["93.184.215.15"],
  "rebind.acme.example": ["10.0.0.1"],
};

/** One request as `connect` saw it. */
interface Seen {
  readonly url: string;
  readonly method: string;
  readonly address: EgressAddress | undefined;
  readonly authorization: string | null;
  readonly body: string;
}

/** A runtime whose `connect` records each request and answers from `answers` in turn. */
function recording(answers: readonly Response[]): {
  runtime: ReturnType<typeof fakeEgressRuntime>;
  seen: Seen[];
} {
  const seen: Seen[] = [];
  let next = 0;
  const runtime = fakeEgressRuntime(DNS, async (request, address) => {
    seen.push({
      url: request.url,
      method: request.method,
      address,
      authorization: request.headers.get("authorization"),
      body: await request.text(),
    });
    const answer = answers[next];
    next += 1;
    return answer ?? new Response("no more answers", { status: 599 });
  });
  return { runtime, seen };
}

/** A redirect answer to `location`. */
const redirect = (status: number, location: string): Response =>
  new Response(null, { status, headers: { location } });

/** The refusal `work` rejects with. */
async function refusalOf(work: Promise<unknown>): Promise<EgressRefusedError> {
  const caught: unknown = await work.then(
    () => undefined,
    (error: unknown) => error,
  );
  if (!isRefusal(caught, EgressRefusedError)) throw new Error("expected an egress refusal");
  return caught;
}

describe(egressFetch, () => {
  it("never connects to a refused URL", async () => {
    const { runtime, seen } = recording([]);
    expect((await refusalOf(egressFetch("https://169.254.169.254/", { runtime }))).reason).toBe(
      "floor_host",
    );
    expect((await refusalOf(egressFetch("https://rebind.acme.example/", { runtime }))).reason).toBe(
      "floor_address",
    );
    expect(seen).toEqual([]);
  });

  it("connects to the checked address and keeps the request", async () => {
    const { runtime, seen } = recording([new Response("ok", { status: 202 })]);
    const response = await egressFetch("https://a.acme.example/in", {
      runtime,
      method: "POST",
      body: "{}",
    });
    expect(response.status).toBe(202);
    expect(seen).toEqual([
      {
        url: "https://a.acme.example/in",
        method: "POST",
        address: { address: "93.184.215.14", family: 4 },
        authorization: null,
        body: "{}",
      },
    ]);
  });

  it("returns a 3xx as it came when no redirect is allowed", async () => {
    const { runtime, seen } = recording([redirect(302, "https://rebind.acme.example/")]);
    const response = await egressFetch("https://a.acme.example/", { runtime });
    expect(response.status).toBe(302);
    expect(seen).toHaveLength(1);
  });

  it("checks every redirect hop again and refuses one that resolves to the floor", async () => {
    const { runtime, seen } = recording([redirect(302, "https://rebind.acme.example/admin")]);
    const refused = await refusalOf(
      egressFetch("https://a.acme.example/", { runtime, egress: { maxRedirects: 3 } }),
    );
    expect(refused.toEnvelope().details).toEqual({
      host: "rebind.acme.example",
      reason: "floor_address",
    });
    expect(seen.map(({ url }) => url)).toEqual(["https://a.acme.example/"]);
  });

  it("turns a 303 into a GET without a body and drops credentials on another origin", async () => {
    const { runtime, seen } = recording([
      redirect(303, "https://b.acme.example/done"),
      new Response("done"),
    ]);
    const response = await egressFetch("https://a.acme.example/start", {
      runtime,
      method: "POST",
      body: "payload",
      headers: { authorization: "Bearer t" },
      egress: { maxRedirects: 1 },
    });
    expect(await response.text()).toBe("done");
    expect(seen[1]).toEqual({
      url: "https://b.acme.example/done",
      method: "GET",
      address: { address: "93.184.215.15", family: 4 },
      authorization: null,
      body: "",
    });
  });

  it("replays the body on a 307 and keeps credentials on the same origin", async () => {
    const { runtime, seen } = recording([redirect(307, "/again"), new Response("ok")]);
    await egressFetch("https://a.acme.example/start", {
      runtime,
      method: "PUT",
      body: "payload",
      headers: { authorization: "Bearer t" },
      egress: { maxRedirects: 1 },
    });
    expect(seen[1]).toMatchObject({
      url: "https://a.acme.example/again",
      method: "PUT",
      authorization: "Bearer t",
      body: "payload",
    });
  });

  it("stops at maxRedirects", async () => {
    const { runtime } = recording([
      redirect(301, "https://b.acme.example/1"),
      redirect(301, "https://a.acme.example/2"),
    ]);
    const refused = await refusalOf(
      egressFetch("https://a.acme.example/", { runtime, egress: { maxRedirects: 1 } }),
    );
    expect(refused.toEnvelope().details).toEqual({
      host: "a.acme.example",
      reason: "too_many_redirects",
    });
  });

  it("refuses a redirect it cannot read and returns one without a location", async () => {
    const { runtime } = recording([redirect(302, "https://[bad/")]);
    expect(
      (
        await refusalOf(
          egressFetch("https://a.acme.example/", { runtime, egress: { maxRedirects: 2 } }),
        )
      ).reason,
    ).toBe("url");
    const bare = recording([new Response(null, { status: 302 })]);
    const response = await egressFetch("https://a.acme.example/", {
      runtime: bare.runtime,
      egress: { maxRedirects: 2 },
    });
    expect(response.status).toBe(302);
  });
});
