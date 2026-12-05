/**
 * Stackra file contract:
 * Purpose: unit tests of `probeOwnerOf`, the per-app rule for the probe routes: a standalone service always serves its
 *          own (two standalone services both do); inside a host app the first member does and no other; the root
 *          runway's `probes.service` hands them to another member of that host app, and leaves another host app with
 *          its first member; a key that is no host-app member (a standalone service's included) is
 *          `probe_service_unknown` (whose only fix, in a repository with no host app, is deleting the key), a key two
 *          host apps share is `probe_service_ambiguous`, and then no service owns
 *          them; members are told apart by folder, so two folders with one name never both own them.
 * Boundary: test only; pure inputs, no file system.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0091 (amendment of 2026-12-05: the probe routes); STA-3274.
 */
import { describe, expect, it } from "@stackra/testing";

import { probeOwnerOf } from "#core/functions/probe-owner-of.function";

/** The root runway's path as a service two folders down sees it. */
const RUNWAY = "../../runway.yaml";

/** A member at `path`, keyed by its folder name. */
const at = (path: string): { path: string; key: string } => ({
  path,
  key: path.split("/").at(-1) ?? path,
});

describe(probeOwnerOf, () => {
  it("gives every standalone service its own probe routes", () => {
    for (const member of [at("services/shop"), at("services/billing")])
      expect(probeOwnerOf({ member, runway: RUNWAY })).toEqual({
        owner: member.path,
        owns: true,
        errors: [],
      });
  });

  it("gives them to the first member of a host app, and to no other member", () => {
    const app = [at("services/academy/sales"), at("services/stock")];
    expect(app.map((member) => probeOwnerOf({ member, app, runway: RUNWAY }).owns)).toEqual([
      true,
      false,
    ]);
  });

  it("gives them to the host-app member probes.service names; another host app keeps its first member", () => {
    const app = [at("services/academy/sales"), at("services/stock")];
    const other = [at("platform/ledger"), at("platform/reports")];
    const hostMembers = [...app, ...other];
    const owns = (member: { path: string; key: string }, members: typeof app): boolean =>
      probeOwnerOf({ member, app: members, hostMembers, named: "stock", runway: RUNWAY }).owns;
    expect(app.map((member) => owns(member, app))).toEqual([false, true]);
    expect(other.map((member) => owns(member, other))).toEqual([true, false]);
    // A standalone service still serves its own.
    expect(
      probeOwnerOf({ member: at("services/web"), hostMembers, named: "stock", runway: RUNWAY })
        .owns,
    ).toBe(true);
  });

  it("refuses a probes.service that names no host-app member, a standalone service's included", () => {
    const hostMembers = [at("services/academy/sales"), at("services/stock")];
    const ownership = probeOwnerOf({
      member: at("services/web"),
      hostMembers,
      named: "web",
      runway: RUNWAY,
    });
    expect(ownership.owns).toBe(false);
    expect(ownership.errors).toEqual([
      {
        code: "probe_service_unknown",
        file: RUNWAY,
        line: 0,
        column: 0,
        subject: "probes.service",
        message:
          "`probes.service` in the root runway.yaml names `web`, which is no member of a host app (host-app members: sales, stock); a standalone service always serves its own probes",
        fix: "set `probes.service` to a host-app member (sales, stock), or delete it so each host app's first member serves /healthz and /readyz",
      },
    ]);
  });

  it("tells a repository with no host app to delete probes.service, its only fix", () => {
    const ownership = probeOwnerOf({
      member: at("services/web"),
      hostMembers: [],
      named: "web",
      runway: RUNWAY,
    });
    expect(ownership.owns).toBe(false);
    expect(ownership.errors.map(({ code, message, fix }) => ({ code, message, fix }))).toEqual([
      {
        code: "probe_service_unknown",
        message:
          "`probes.service` in the root runway.yaml names `web`, but no service of this repository sits in a host app, so the key has nothing to choose: every standalone service serves its own probes",
        fix: "delete `probes.service` from the root runway.yaml",
      },
    ]);
  });

  it("refuses a probes.service two host apps share, and never lets two folders with one name both own them", () => {
    const hostMembers = [at("services/sales"), at("platform/sales")];
    const ownership = probeOwnerOf({
      member: at("services/sales"),
      app: [at("services/sales")],
      hostMembers,
      named: "sales",
      runway: RUNWAY,
    });
    expect(ownership.owns).toBe(false);
    expect(ownership.errors.map(({ code }) => code)).toEqual(["probe_service_ambiguous"]);
    // Without a key: one app's `sales` owns its app's routes, the other's is a second member of its own app.
    const app = [at("platform/ledger"), at("platform/sales")];
    expect(probeOwnerOf({ member: at("platform/sales"), app, runway: RUNWAY }).owns).toBe(false);
  });
});
