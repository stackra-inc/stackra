/**
 * Stackra file contract:
 * Purpose: unit tests of `probeOwnerOf`, the rule that picks the one service of an app that serves `/healthz` and
 *          `/readyz`: an app with one service gives them to it; with several, the first in the app's declared order
 *          owns them and no other does; the root runway's `probes.service` hands them to the service it names; a name
 *          that is no service of the app is refused (`probe_service_unknown`) and then no service owns them; a member
 *          the declared order leaves out still counts, after the declared ones.
 * Boundary: test only; pure inputs, no file system.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0091 (amendment of 2026-12-05: the probe routes); STA-3274.
 */
import { describe, expect, it } from "@stackra/testing";

import { probeOwnerOf } from "#core/functions/probe-owner-of.function";

/** The root runway's path as a service two folders down sees it. */
const RUNWAY = "../../runway.yaml";

describe(probeOwnerOf, () => {
  it("gives the probe routes to the only service of a one-service app", () => {
    expect(probeOwnerOf({ member: "shop", services: ["shop"], runway: RUNWAY })).toEqual({
      owner: "shop",
      owns: true,
      errors: [],
    });
  });

  it("gives them to the first service in the app's declared order, and to no other, in a several-service app", () => {
    const services = ["stock", "billing", "shop"];
    // Declared order, not name order: `billing` sorts first but `stock` is declared first.
    const owners = services.map((member) => probeOwnerOf({ member, services, runway: RUNWAY }));
    expect(owners.map(({ owner }) => owner)).toEqual(["stock", "stock", "stock"]);
    expect(owners.map(({ owns }) => owns)).toEqual([true, false, false]);
    expect(owners.flatMap(({ errors }) => errors)).toEqual([]);
  });

  it("gives them to the service the root runway names in probes.service instead of the first", () => {
    const services = ["stock", "billing", "shop"];
    const owners = services.map((member) =>
      probeOwnerOf({ member, services, named: "shop", runway: RUNWAY }),
    );
    expect(owners.map(({ owns }) => owns)).toEqual([false, false, true]);
    expect(owners.every(({ owner }) => owner === "shop")).toBe(true);
  });

  it("refuses a probes.service that names no service of the app, naming the ones it has, and gives the routes to none", () => {
    const ownership = probeOwnerOf({
      member: "stock",
      services: ["stock", "billing"],
      named: "gateway",
      runway: RUNWAY,
    });
    expect(ownership.owns).toBe(false);
    expect(ownership.owner).toBeUndefined();
    expect(ownership.errors).toEqual([
      {
        code: "probe_service_unknown",
        file: RUNWAY,
        line: 0,
        column: 0,
        subject: "probes.service",
        message:
          "`probes.service` in the root runway.yaml names `gateway`, which is not a service of this app (its services: stock, billing)",
        fix: "set `probes.service` to one of stock, billing, or delete it so the first service (stock) serves /healthz and /readyz",
      },
    ]);
  });

  it("counts a member the declared order leaves out, after the declared services", () => {
    expect(probeOwnerOf({ member: "shop", services: [], runway: RUNWAY }).owns).toBe(true);
    expect(probeOwnerOf({ member: "shop", services: ["stock"], runway: RUNWAY }).owns).toBe(false);
    expect(
      probeOwnerOf({ member: "shop", services: ["stock"], named: "shop", runway: RUNWAY }),
    ).toEqual({ owner: "shop", owns: true, errors: [] });
  });
});
