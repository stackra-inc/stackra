/**
 * Stackra file contract:
 * Purpose: unit tests of `networkKeyOf` (STA-3683): IPv4 kept as it is; IPv6 cut to its `/64` in every text form
 *          (full, `::`-compressed, upper case, with a zone); the IPv4-mapped form counted as its IPv4 address; and
 *          text that is neither kept, never thrown on.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; STA-3683; RFC 4291.
 */
import { describe, expect, it } from "@stackra/testing";

import { networkKeyOf } from "#core/functions/network-key-of.function";

describe("networkKeyOf", () => {
  it("keeps an IPv4 address", () => {
    expect(networkKeyOf(" 203.0.113.7 ")).toBe("203.0.113.7");
  });

  it("cuts IPv6 to its /64 whatever the text form", () => {
    const prefix = "2001:db8:1:2::/64";
    expect(networkKeyOf("2001:0db8:0001:0002:aaaa:bbbb:cccc:dddd")).toBe(prefix);
    expect(networkKeyOf("2001:db8:1:2::1")).toBe(prefix);
    expect(networkKeyOf("2001:DB8:1:2:FFFF::9")).toBe(prefix);
    expect(networkKeyOf("2001:db8:1:2::1%eth0")).toBe(prefix);
    expect(networkKeyOf("2001:db8::1")).toBe("2001:db8:0:0::/64");
    expect(networkKeyOf("::1")).toBe("0:0:0:0::/64");
  });

  it("counts an IPv4-mapped address as its IPv4 address", () => {
    expect(networkKeyOf("::ffff:192.0.2.1")).toBe("192.0.2.1");
    expect(networkKeyOf("::ffff:c000:201")).toBe("192.0.2.1");
  });

  it("keeps text that is no address, lower-cased", () => {
    expect(networkKeyOf("Not:An:Address")).toBe("not:an:address");
    expect(networkKeyOf("1:2:3:4:5:6:7:8:9")).toBe("1:2:3:4:5:6:7:8:9");
    expect(networkKeyOf("1::2::3")).toBe("1::2::3");
  });
});
