/**
 * Stackra file contract:
 * Purpose: unit tests of `resolveCallClient` (STA-3968): an edge-signed address wins once its HMAC verifies under any
 *          active key and it is fresh; a forged, stale, unsigned or malformed one counts for nothing, and the trusted
 *          proxy header, then the peer address, decide; the legacy `stackra-visitor` name is read only for a signed
 *          address, never for a visitor token; a raw client header the host did not configure is never read; the user
 *          agent rides along; no source is no client; the keys are read only when a forwarded address is present.
 * Boundary: test only; Web Crypto of the test runtime stands in for the Worker's.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0217 (amendment of 2026-12-09); ADR 0437 (decision 4).
 */
import { FORWARDED_CLIENT_HEADER } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { hmacBase64Url } from "#core/functions/hmac-base64url.function";
import { resolveCallClient } from "#server/functions/resolve-call-client.function";

const NOW = 1_765_300_000_000;
const SECONDS = Math.floor(NOW / 1000);

/** The forwarded header value an edge Worker signs for `address` at `seconds` under `key`. */
async function signed(address: string, key: string, seconds = SECONDS): Promise<string> {
  return `${address};${seconds};${await hmacBase64Url(`${address};${seconds}`, key)}`;
}

/** A request carrying `headers`. */
function requestWith(headers: Record<string, string>): Request {
  return new Request("https://api.example.test/waitlist", { method: "POST", headers });
}

/** The options of a service whose edge keys are `keys`, pinned to `NOW`. */
function options(keys: readonly string[] = ["new-key", "old-key"], extra: object = {}) {
  return { keys: async () => keys, now: NOW, remoteAddress: "10.0.0.9", ...extra };
}

describe(resolveCallClient, () => {
  it("takes an edge-signed address under any active key, and the user agent", async () => {
    const request = requestWith({
      [FORWARDED_CLIENT_HEADER]: await signed("203.0.113.7", "old-key"),
      "user-agent": "Mozilla/5.0",
    });
    expect(await resolveCallClient(request, options())).toEqual({
      address: "203.0.113.7",
      userAgent: "Mozilla/5.0",
    });
    const six = requestWith({ [FORWARDED_CLIENT_HEADER]: await signed("2001:db8::1", "new-key") });
    expect(await resolveCallClient(six, options())).toEqual({ address: "2001:db8::1" });
  });

  it("ignores a forged, stale, unsigned or malformed forwarded address and falls back to the peer", async () => {
    const values = [
      await signed("203.0.113.7", "attacker-key"),
      await signed("203.0.113.7", "new-key", SECONDS - 120),
      "203.0.113.7",
      `203.0.113.7;${SECONDS};`,
      await signed("evil\\nvalue", "new-key"),
    ];
    for (const value of values)
      expect(
        await resolveCallClient(requestWith({ [FORWARDED_CLIENT_HEADER]: value }), options()),
      ).toEqual({ address: "10.0.0.9" });
    // with no keys bound, even a well-signed address counts for nothing
    const request = requestWith({
      [FORWARDED_CLIENT_HEADER]: await signed("203.0.113.7", "new-key"),
    });
    expect(await resolveCallClient(request, { remoteAddress: "10.0.0.9", now: NOW })).toEqual({
      address: "10.0.0.9",
    });
  });

  it("reads the legacy stackra-visitor name for a signed address only, never a visitor token", async () => {
    const legacy = requestWith({ "Stackra-Visitor": await signed("198.51.100.4", "new-key") });
    expect(await resolveCallClient(legacy, options())).toEqual({ address: "198.51.100.4" });
    const token = requestWith({ "stackra-visitor": "v1.anon_01j9z3k4m5n6p7q8r9s0t1v2a1.sig" });
    expect(await resolveCallClient(token, options())).toEqual({ address: "10.0.0.9" });
  });

  it("reads a proxy header only when the host configured it, its right-most entry", async () => {
    const request = requestWith({ "x-forwarded-for": "6.6.6.6, 192.0.2.10" });
    expect(await resolveCallClient(request, options())).toEqual({ address: "10.0.0.9" });
    expect(
      await resolveCallClient(request, options(undefined, { trustedHeader: "x-forwarded-for" })),
    ).toEqual({ address: "192.0.2.10" });
    // a configured header that holds no address falls back to the peer
    const junk = requestWith({ "x-forwarded-for": "not an address" });
    expect(
      await resolveCallClient(junk, options(undefined, { trustedHeader: "x-forwarded-for" })),
    ).toEqual({ address: "10.0.0.9" });
  });

  it("names no client without a source, and reads the keys only for a forwarded address", async () => {
    let reads = 0;
    const keys = async () => {
      reads += 1;
      return ["new-key"];
    };
    expect(await resolveCallClient(requestWith({}), { keys, now: NOW })).toBeUndefined();
    expect(reads).toBe(0);
    await resolveCallClient(
      requestWith({ [FORWARDED_CLIENT_HEADER]: await signed("203.0.113.7", "new-key") }),
      { keys, now: NOW },
    );
    expect(reads).toBe(1);
  });
});
