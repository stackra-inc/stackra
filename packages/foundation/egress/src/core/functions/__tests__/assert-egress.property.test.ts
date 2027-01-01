/**
 * Stackra file contract:
 * Purpose: the property test of `assertEgress` against DNS rebinding: whatever floor address (loopback, RFC 1918,
 *          carrier-grade NAT, link-local and metadata, IPv4-mapped IPv6, IPv6 unique-local) a public name resolves to,
 *          alone or among public addresses in any order, the name is refused with `floor_address`.
 * Boundary: test only; fast-check generates the addresses and a fake runtime answers DNS with them, so nothing is
 *           resolved or sent.
 * Runtime: node (vitest)
 * Governing contract: ADR 0546 (decisions 1 and 2, Enforcement); ADR 0543 (decision 4); ADR 0182 (unit tier).
 */
import { describe, expect, it } from "@stackra/testing";
import * as fc from "fast-check";

import { assertEgress } from "#core/functions/assert-egress.function";
import { fakeEgressRuntime } from "#testing/fakes/egress-runtime.fake";

/** An octet. */
const octet = fc.integer({ min: 0, max: 255 });

/** An IPv4 floor address, from the ranges an SSRF aims at. */
const floorV4 = fc.oneof(
  fc.tuple(octet, octet, octet).map(([b, c, d]) => `10.${b}.${c}.${d}`),
  fc.tuple(octet, octet, octet).map(([b, c, d]) => `127.${b}.${c}.${d}`),
  fc.tuple(octet, octet).map(([c, d]) => `169.254.${c}.${d}`),
  fc.tuple(fc.integer({ min: 16, max: 31 }), octet, octet).map(([b, c, d]) => `172.${b}.${c}.${d}`),
  fc.tuple(octet, octet).map(([c, d]) => `192.168.${c}.${d}`),
  fc
    .tuple(fc.integer({ min: 64, max: 127 }), octet, octet)
    .map(([b, c, d]) => `100.${b}.${c}.${d}`),
  fc.tuple(octet, octet, octet).map(([b, c, d]) => `0.${b}.${c}.${d}`),
);

/** A floor address of either family. */
const floor = fc.oneof(
  floorV4,
  floorV4.map((v4) => `::ffff:${v4}`),
  fc.integer({ min: 0, max: 0xff_ff }).map((group) => `fd00:ec2::${group.toString(16)}`),
  fc.integer({ min: 0xfc_00, max: 0xfd_ff }).map((group) => `${group.toString(16)}::1`),
  fc.constant("::1"),
);

/** Public addresses a rebinding answer may mix in. */
const publicAddress = fc.constantFrom("93.184.215.14", "1.1.1.1", "2606:4700::1111", "8.8.8.8");

describe("assertEgress (property)", () => {
  it("refuses a name whenever any address it resolves to is on the floor", async () => {
    await fc.assert(
      fc.asyncProperty(
        floor,
        fc.array(publicAddress, { maxLength: 3 }),
        fc.nat(),
        async (bad, good, at) => {
          const answer: string[] = [...good];
          answer.splice(at % (good.length + 1), 0, bad);
          const runtime = fakeEgressRuntime({ "rebind.acme.example": answer });
          await expect(
            assertEgress("https://rebind.acme.example/", {}, runtime),
          ).rejects.toMatchObject({
            code: "egress_refused",
            reason: "floor_address",
          });
        },
      ),
      { numRuns: 500 },
    );
  });
});
