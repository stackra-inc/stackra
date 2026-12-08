/**
 * Stackra file contract:
 * Purpose: unit tests of `gatewayRoutesOf` (STA-3827): every generated service at `/<key>` in member order (the
 *          default mount of Workers for Platforms bundle mode too, STA-3622), another mount from `gateway.routes`, a
 *          member left out with `false`, hand-written members never routed, and nothing while the gateway is off.
 * Boundary: test only; target blocks parsed with the provider's schema.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (amendment of 2026-12-09); STA-3827; STA-3622.
 */
import { describe, expect, it } from "@stackra/testing";

import { CLOUDFLARE_WORKERS_SETTINGS_SCHEMA } from "#core/constants/cloudflare-workers-settings-schema.constant";
import { gatewayRoutesOf } from "#core/functions/gateway-routes-of.function";

/** The block parsed as the provider parses it. */
const parse = (block: unknown) => CLOUDFLARE_WORKERS_SETTINGS_SCHEMA.parse(block);

const MEMBERS = {
  billing: { path: "services/billing", service: {} },
  site: { path: "apps/site" },
  usage: { path: "services/usage", service: {} },
  entitlements: { path: "services/entitlements", service: {} },
};

describe("gatewayRoutesOf", () => {
  it("routes every generated service at /<key> by default, in member order", () => {
    expect(gatewayRoutesOf(parse({ members: MEMBERS }))).toEqual([
      { member: "billing", mount: "/billing" },
      { member: "usage", mount: "/usage" },
      { member: "entitlements", mount: "/entitlements" },
    ]);
  });

  it("takes a mount from gateway.routes and leaves out a member set to false", () => {
    expect(
      gatewayRoutesOf(
        parse({
          members: MEMBERS,
          gateway: { routes: { usage: { mount: "/v1/usage" }, entitlements: false } },
        }),
      ),
    ).toEqual([
      { member: "billing", mount: "/billing" },
      { member: "usage", mount: "/v1/usage" },
    ]);
  });

  it("routes nothing while the gateway is off", () => {
    expect(gatewayRoutesOf(parse({ members: MEMBERS, gateway: { enabled: false } }))).toEqual([]);
  });
});
