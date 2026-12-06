/**
 * Stackra file contract:
 * Purpose: unit tests of `isHostedService`, `checkHostedServices` and of `createApp` for a member the process does not
 *          host (STA-3273): with no `STACKRA_HOSTED_SERVICES` every member is hosted; with a list, only the listed
 *          members; `createApp` of an unlisted member boots nothing and answers a placeholder app (`hosted: false`)
 *          whose calls are refused. Round 6 (fail closed): a list naming an engine service name instead of the member
 *          key (the adopted name `orders` for member `shop`) or a typo refuses to start, naming the bundle's members;
 *          an unset list on a self-hosted image of several members refuses; one member, or no self-hosted marker,
 *          starts.
 * Boundary: test only; the environment is passed in, or set and restored around the one `createApp` call.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3273.
 */
import { ConfigInvalidError } from "@stackra/config";
import { describe, expect, it } from "@stackra/testing";

import { ServiceNotHostedError } from "#server/errors/service-not-hosted.error";
import { checkHostedServices } from "#server/functions/check-hosted-services.function";
import { createApp } from "#server/functions/create-app.function";
import { isHostedService } from "#server/functions/is-hosted-service.function";

describe("isHostedService", () => {
  it("hosts every member without a list, and only the listed members with one", () => {
    expect(isHostedService("example", {})).toBe(true);
    expect(isHostedService("example", { STACKRA_HOSTED_SERVICES: "" })).toBe(true);
    expect(isHostedService("digest", { STACKRA_HOSTED_SERVICES: "digest" })).toBe(true);
    expect(isHostedService("example", { STACKRA_HOSTED_SERVICES: "digest" })).toBe(false);
    expect(isHostedService("example", { STACKRA_HOSTED_SERVICES: "digest, example" })).toBe(true);
  });
});

describe("createApp of a member this process does not host", () => {
  it("boots nothing and refuses every call", async () => {
    const before = process.env["STACKRA_HOSTED_SERVICES"];
    process.env["STACKRA_HOSTED_SERVICES"] = "digest";
    try {
      // The wiring is never read past its member key: nothing boots for an unhosted member.
      const app = await createApp(class {} as never, { wiring: { member: "example" } as never });
      expect(app.key).toBe("example");
      expect(app.hosted).toBe(false);
      expect(app.ready()).toBe(false);
      await expect(app.probe("GET", "/healthz")).resolves.toBeUndefined();
      await expect(app.handlers.run(() => 1)).rejects.toBeInstanceOf(ServiceNotHostedError);
      await expect(app.close()).resolves.toBeUndefined();
    } finally {
      if (before === undefined) delete process.env["STACKRA_HOSTED_SERVICES"];
      else process.env["STACKRA_HOSTED_SERVICES"] = before;
    }
  });
});

describe("checkHostedServices (round 6: fail closed)", () => {
  const bundle = ["example", "shop"] as const;

  it("refuses an adopted engine name where the member key belongs, naming the bundle's members", () => {
    // golden adopted-encore-names: member shop runs as the engine service orders
    expect(() =>
      checkHostedServices("shop", bundle, { STACKRA_HOSTED_SERVICES: "orders" }),
    ).toThrow(ConfigInvalidError);
    expect(() =>
      checkHostedServices("shop", bundle, { STACKRA_HOSTED_SERVICES: "orders" }),
    ).toThrow(/names orders, which this image does not bundle; its members: example, shop/);
    // the member key boots it
    expect(() =>
      checkHostedServices("shop", bundle, { STACKRA_HOSTED_SERVICES: "shop" }),
    ).not.toThrow();
    expect(isHostedService("shop", { STACKRA_HOSTED_SERVICES: "shop" })).toBe(true);
  });

  it("refuses a typo among good names", () => {
    expect(() =>
      checkHostedServices("shop", bundle, { STACKRA_HOSTED_SERVICES: "shop, exmaple" }),
    ).toThrow(/names exmaple/);
  });

  it("refuses an unset list on a self-hosted image of several members, and starts with one member", () => {
    expect(() => checkHostedServices("shop", bundle, { STACKRA_HOSTING: "compose" })).toThrow(
      /is unset on a self-hosted image that bundles several members \(example, shop\)/,
    );
    expect(() =>
      checkHostedServices("shop", bundle, {
        STACKRA_HOSTING: "compose",
        STACKRA_HOSTED_SERVICES: " ",
      }),
    ).toThrow(ConfigInvalidError);
    expect(() =>
      checkHostedServices("shop", ["shop"], { STACKRA_HOSTING: "compose" }),
    ).not.toThrow();
    // an entry with no bundle cannot prove one member on a self-hosted image
    expect(() => checkHostedServices("shop", undefined, { STACKRA_HOSTING: "compose" })).toThrow(
      ConfigInvalidError,
    );
  });

  it("refuses an entry whose own key is not in its bundle", () => {
    expect(() => checkHostedServices("billing", bundle, {})).toThrow(
      /its key billing is not among the members its image bundles \(example, shop\)/,
    );
  });

  it("hosts every member on a managed cloud or in dev, where neither variable is set", () => {
    expect(() => checkHostedServices("shop", bundle, {})).not.toThrow();
    expect(() => checkHostedServices("shop", undefined, {})).not.toThrow();
  });

  it("makes createApp refuse to start before anything boots", async () => {
    const before = process.env["STACKRA_HOSTED_SERVICES"];
    process.env["STACKRA_HOSTED_SERVICES"] = "orders";
    try {
      await expect(
        createApp(class {} as never, { wiring: { member: "shop" } as never, bundle }),
      ).rejects.toBeInstanceOf(ConfigInvalidError);
    } finally {
      if (before === undefined) delete process.env["STACKRA_HOSTED_SERVICES"];
      else process.env["STACKRA_HOSTED_SERVICES"] = before;
    }
  });
});
