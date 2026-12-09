/**
 * Stackra file contract:
 * Purpose: unit tests of `isFloorHost`: loopback, private, carrier-grade NAT, link-local and metadata, multicast and
 *          reserved IPv4; loopback, unique-local, link-local, multicast, documentation and IPv4-in-IPv6 addresses
 *          (as the URL parser spells them); local names; the deployment's extra entries; and public hosts that pass.
 * Boundary: test only; pure function.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0543 (decision 4: the floor); ADR 0546 (moved from @stackra/sandbox).
 */
import { describe, expect, it } from "@stackra/testing";

import { isFloorHost } from "#core/functions/is-floor-host.function";

/** The hostname the URL parser leaves for `url`. */
const hostOf = (url: string): string => new URL(url).hostname;

describe(isFloorHost, () => {
  it("puts the special IPv4 ranges on the floor, however the URL spells them", () => {
    for (const url of [
      "http://127.0.0.1/",
      "http://2130706433/",
      "http://0x7f.1/",
      "http://10.1.2.3/",
      "http://172.16.0.1/",
      "http://172.31.255.255/",
      "http://192.168.1.1/",
      "http://169.254.169.254/latest/meta-data/",
      "http://100.64.0.1/",
      "http://0.0.0.0/",
      "http://224.0.0.1/",
      "http://255.255.255.255/",
      "http://198.18.0.1/",
    ])
      expect(isFloorHost(hostOf(url), []), url).toBe(true);
  });

  it("puts the special IPv6 ranges and IPv4 inside IPv6 on the floor", () => {
    for (const url of [
      "http://[::1]/",
      "http://[::]/",
      "http://[fd00:ec2::254]/",
      "http://[fc00::1]/",
      "http://[fe80::1]/",
      "http://[ff02::1]/",
      "http://[2001:db8::1]/",
      "http://[::ffff:127.0.0.1]/",
      "http://[::ffff:169.254.169.254]/",
      "http://[64:ff9b::10.0.0.1]/",
    ])
      expect(isFloorHost(hostOf(url), []), url).toBe(true);
  });

  it("puts local names and the deployment's own entries on the floor", () => {
    for (const host of [
      "localhost",
      "api.localhost",
      "printer.local",
      "metadata.google.internal",
      "router.home.arpa",
      "",
    ])
      expect(isFloorHost(host, []), host).toBe(true);
    expect(isFloorHost("api.control.example", ["*.control.example"])).toBe(true);
    expect(isFloorHost("console.example", ["console.example"])).toBe(true);
  });

  it("lets public hosts and addresses through", () => {
    for (const host of [
      "api.github.com",
      "registry.npmjs.org",
      "8.8.8.8",
      "172.32.0.1",
      "100.128.0.1",
      hostOf("http://[2606:4700::1111]/"),
      hostOf("http://[::ffff:8.8.8.8]/"),
    ])
      expect(isFloorHost(host, ["*.control.example"]), host).toBe(false);
  });
});
