/**
 * Stackra file contract:
 * Purpose: unit tests of `isLoopbackHost`: `localhost`, its subdomains, the whole `127.0.0.0/8` block and `[::1]` are
 *          the local machine; a real host, a look-alike and a private-network address are not.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); STA-3919.
 */
import { describe, expect, it } from "@stackra/testing";

import { isLoopbackHost } from "#core/functions/is-loopback-host.function";

describe("isLoopbackHost", () => {
  it.each([
    "localhost",
    "LOCALHOST",
    "localhost.",
    "app.localhost",
    "127.0.0.1",
    "127.1.2.3",
    "[::1]",
    "[::ffff:7f00:1]",
  ])("takes %s as the local machine", (host) => {
    expect(isLoopbackHost(host)).toBe(true);
  });

  it.each([
    "app.acme.example",
    "localhost.acme.example",
    "mylocalhost",
    "128.0.0.1",
    "10.0.0.1",
    "192.168.1.5",
    "[2001:db8::1]",
  ])("does not take %s for the local machine", (host) => {
    expect(isLoopbackHost(host)).toBe(false);
  });

  it("reads what URL gives for each spelling", () => {
    for (const origin of [
      "http://127.0.0.1:3000",
      "http://[::1]:3000",
      "http://[::ffff:127.0.0.1]",
    ])
      expect(isLoopbackHost(new URL(origin).hostname)).toBe(true);
  });
});
