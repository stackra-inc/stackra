/**
 * Stackra file contract:
 * Purpose: unit tests of `dohResolver`: it asks the fixed endpoint for A and AAAA, keeps their addresses with the
 *          family and skips CNAME records, and rejects on a failed query or a DNS error status.
 * Boundary: test only; a fake `send` answers, so nothing reaches a DNS-over-HTTPS service.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0546 (decision 4); RFC 8484.
 */
import { describe, expect, it } from "@stackra/testing";

import { dohResolver } from "#core/functions/doh-resolver.function";

/** A JSON answer. */
const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/dns-json" },
  });

describe(dohResolver, () => {
  it("answers the A and AAAA addresses from the fixed endpoint", async () => {
    const asked: string[] = [];
    const resolve = dohResolver("https://doh.test/dns-query", (request) => {
      asked.push(request.url);
      expect(request.headers.get("accept")).toBe("application/dns-json");
      const type = new URL(request.url).searchParams.get("type");
      return Promise.resolve(
        json({
          Status: 0,
          Answer:
            type === "A"
              ? [
                  { type: 5, data: "edge.acme.example." },
                  { type: 1, data: "93.184.215.14" },
                ]
              : [{ type: 28, data: "2606:4700::1111" }],
        }),
      );
    });
    expect(await resolve("hooks.acme.example")).toEqual([
      { address: "93.184.215.14", family: 4 },
      { address: "2606:4700::1111", family: 6 },
    ]);
    expect(asked).toEqual([
      "https://doh.test/dns-query?name=hooks.acme.example&type=A",
      "https://doh.test/dns-query?name=hooks.acme.example&type=AAAA",
    ]);
  });

  it("rejects a failed query and a DNS error status", async () => {
    await expect(
      dohResolver("https://doh.test/", () => Promise.resolve(json({}, 502)))("a.example"),
    ).rejects.toThrow(/502/);
    await expect(
      dohResolver("https://doh.test/", () => Promise.resolve(json({ Status: 3 })))("a.example"),
    ).rejects.toThrow(/status 3/);
  });
});
