/**
 * Stackra file contract:
 * Purpose: unit tests of `planDns` and `dnsPlanLines` (STA-3856, owner ruling 2026-12-09 "yes runway owns dns"):
 *          the owner's hand-made CNAME for `id.staging.figentra.com` is adopted (marked, nothing else changed) and its
 *          ingress rule goes in before the catch-all with every other rule and setting kept; a fresh hostname is
 *          created (with the catch-all on an empty tunnel); a second run keeps everything; a record Runway did not
 *          create and that differs, or one another runway marked, is refused with its rule; Runway's own record and
 *          rule are updated in place; a hostname no longer declared loses its record and rule; a locally managed
 *          tunnel, a configuration with no catch-all and a note too long for the mark are refused.
 * Boundary: test only; plain live state, no Cloudflare.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3856.
 */
import { describe, expect, it } from "@stackra/testing";

import { DnsChangeKind } from "#core/enums/dns-change-kind.enum";
import { dnsPlanLines } from "#core/functions/dns-plan-lines.function";
import { planDns } from "#core/functions/plan-dns.function";
import { tunnelHostsOf } from "#core/functions/tunnel-hosts-of.function";
import type { DnsLive } from "#core/types/dns-live.type";
import type { DnsRecord } from "#core/types/dns-record.type";
import type { TunnelConfig } from "#core/types/tunnel-config.type";
import {
  ACCOUNT_ID,
  ID_STAGING,
  TUNNEL_ID,
  TUNNEL_TARGET,
  ZONE_ID,
  opsTunnelConfig,
  tunnelRunway,
} from "#core/functions/__tests__/fixtures/tunnel-runway.fixture";

/** The mark of figentra in staging. */
const MARK = "managed-by: runway figentra/staging";

/** Who plans. */
const OWNER = { project: "figentra", environment: "staging" };

/** The CNAME the owner made by hand on 9 Dec 2026: identical to the declared one, with no comment. */
const HAND: DnsRecord = {
  zoneId: ZONE_ID,
  id: "rec-owner",
  name: "id.staging.figentra.com",
  type: "CNAME",
  content: TUNNEL_TARGET,
  proxied: true,
};

/** The staging hostnames of `hostnames`, zone ids resolved. */
const hostsOf = (hostnames: readonly Record<string, unknown>[] = [ID_STAGING]) =>
  tunnelHostsOf(tunnelRunway(hostnames), "staging").map((host) => ({
    ...host,
    zoneId: host.zoneId ?? ZONE_ID,
  }));

/** Live state over `records` and the tunnel's `config`; marked records are found by the mark, as the run does. */
function live(
  records: readonly DnsRecord[] = [],
  config: TunnelConfig = opsTunnelConfig(),
): DnsLive {
  const byName = new Map<string, DnsRecord[]>();
  for (const record of records)
    byName.set(record.name, [...(byName.get(record.name) ?? []), record]);
  return {
    records: byName,
    marked: records.filter((record) => (record.comment ?? "").includes(MARK)),
    tunnels: new Map([[TUNNEL_ID, config]]),
    accountId: ACCOUNT_ID,
  };
}

describe("planDns", () => {
  it("adopts the owner's identical CNAME and adds the HTTP/2 rule before the catch-all, keeping every other rule", () => {
    const plan = planDns(hostsOf(), live([HAND]), OWNER);

    // What `runway dns plan --env staging` prints for the real case.
    expect(dnsPlanLines(plan)).toEqual([
      `adopt  record  CNAME id.staging.figentra.com → ${TUNNEL_TARGET} (proxied): identical record made outside Runway; Runway marks it "${MARK}" and changes nothing else`,
      "create ingress id.staging.figentra.com → http://zitadel:8080 (http2Origin) on tunnel ops-figentra, before the catch-all http_status:404",
      "dns staging: 1 create, 1 adopt",
    ]);
    // Adopting writes the mark only.
    expect(plan.changes[0]).toMatchObject({
      kind: DnsChangeKind.Adopt,
      recordId: "rec-owner",
      record: { ...HAND, comment: MARK },
    });
    // One write of the whole configuration: the other rule, the global setting and the catch-all stay.
    expect(plan.tunnels).toEqual([
      {
        tunnel: "ops-figentra",
        tunnelId: TUNNEL_ID,
        accountId: ACCOUNT_ID,
        config: {
          originRequest: { connectTimeout: 30 },
          ingress: [
            { hostname: "vault.figentra.com", service: "http://infisical:8080" },
            {
              hostname: "id.staging.figentra.com",
              service: "http://zitadel:8080",
              originRequest: { http2Origin: true },
            },
            { service: "http_status:404" },
          ],
        },
      },
    ]);
  });

  it("creates a missing record, and the catch-all after the rule on a tunnel with no rule yet", () => {
    const plan = planDns(hostsOf(), live([], { source: "cloudflare", config: {} }), OWNER);
    expect(dnsPlanLines(plan)).toEqual([
      `create record  CNAME id.staging.figentra.com → ${TUNNEL_TARGET} (proxied) [tunnel ops-figentra, zone figentra.com]`,
      "create ingress id.staging.figentra.com → http://zitadel:8080 (http2Origin) on tunnel ops-figentra, then the catch-all http_status:404 (the tunnel had no rule)",
      "dns staging: 2 create",
    ]);
    expect(plan.changes[0]?.record).toEqual({
      zoneId: ZONE_ID,
      name: "id.staging.figentra.com",
      type: "CNAME",
      content: TUNNEL_TARGET,
      proxied: true,
      comment: MARK,
    });
    expect(plan.tunnels[0]?.config.ingress?.at(-1)).toEqual({ service: "http_status:404" });
  });

  it("keeps everything on a second run", () => {
    const applied = planDns(hostsOf(), live([HAND]), OWNER);
    const config: TunnelConfig = { source: "cloudflare", config: applied.tunnels[0]?.config ?? {} };
    const again = planDns(hostsOf(), live([{ ...HAND, comment: MARK }], config), OWNER);
    expect(again.changes.map((change) => change.kind)).toEqual([
      DnsChangeKind.Keep,
      DnsChangeKind.Keep,
    ]);
    expect(again.tunnels).toEqual([]);
    expect(dnsPlanLines(again).at(-1)).toBe("dns staging: 2 keep");
  });

  it("refuses a record Runway did not create that differs, and leaves the rule with it", () => {
    const other: DnsRecord = { ...HAND, type: "A", content: "203.0.113.7", proxied: false };
    const plan = planDns(hostsOf(), live([other]), OWNER);
    expect(plan.changes.map((change) => [change.kind, change.subject])).toEqual([
      [DnsChangeKind.Refuse, "record"],
      [DnsChangeKind.Refuse, "ingress"],
    ]);
    expect(plan.changes[0]?.detail).toBe(
      `A id.staging.figentra.com → 203.0.113.7 was not created by Runway and is not CNAME id.staging.figentra.com → ${TUNNEL_TARGET} (proxied): the owner removes it, or makes it identical for Runway to adopt`,
    );
    expect(plan.tunnels).toEqual([]);
  });

  it("refuses an unproxied CNAME to the tunnel: identical means proxied too", () => {
    const plan = planDns(hostsOf(), live([{ ...HAND, proxied: false }]), OWNER);
    expect(plan.changes[0]?.kind).toBe(DnsChangeKind.Refuse);
  });

  it("refuses a record another runway marked", () => {
    const theirs = { ...HAND, comment: "managed-by: runway figentra/production" };
    const plan = planDns(hostsOf(), live([theirs]), OWNER);
    expect(plan.changes[0]).toMatchObject({ kind: DnsChangeKind.Refuse, subject: "record" });
    expect(plan.changes[0]?.detail).toContain(
      "is marked by runway figentra/production, not figentra/staging",
    );
  });

  it("updates Runway's own record and replaces the hostname's rule in place", () => {
    const old = {
      ...HAND,
      content: "00000000-0000-4000-8000-000000000000.cfargotunnel.com",
      comment: MARK,
    };
    const config: TunnelConfig = {
      source: "cloudflare",
      config: {
        ingress: [
          { hostname: "id.staging.figentra.com", service: "http://zitadel:8081" },
          { hostname: "vault.figentra.com", service: "http://infisical:8080" },
          { service: "http_status:404" },
        ],
      },
    };
    const plan = planDns(hostsOf(), live([old], config), OWNER);
    expect(dnsPlanLines(plan)).toEqual([
      `update record  CNAME id.staging.figentra.com → 00000000-0000-4000-8000-000000000000.cfargotunnel.com (proxied) → CNAME id.staging.figentra.com → ${TUNNEL_TARGET} (proxied)`,
      "update ingress id.staging.figentra.com → http://zitadel:8081 → id.staging.figentra.com → http://zitadel:8080 (http2Origin) on tunnel ops-figentra",
      "dns staging: 2 update",
    ]);
    expect(plan.changes[0]).toMatchObject({
      recordId: "rec-owner",
      record: { content: TUNNEL_TARGET, comment: MARK },
    });
    // Same position, other rules untouched.
    expect(plan.tunnels[0]?.config.ingress?.map((rule) => rule.hostname)).toEqual([
      "id.staging.figentra.com",
      "vault.figentra.com",
      undefined,
    ]);
  });

  it("deletes the record and rule of a hostname no longer declared, and only Runway's own", () => {
    const gone: DnsRecord = {
      ...HAND,
      id: "rec-old",
      name: "auth.staging.figentra.com",
      comment: MARK,
    };
    const handMade: DnsRecord = { ...HAND, id: "rec-hand", name: "old.staging.figentra.com" };
    const config: TunnelConfig = {
      source: "cloudflare",
      config: {
        ingress: [
          { hostname: "auth.staging.figentra.com", service: "http://zitadel:8080" },
          { hostname: "old.staging.figentra.com", service: "http://legacy:80" },
          { service: "http_status:404" },
        ],
      },
    };
    const plan = planDns(
      hostsOf(),
      live([{ ...HAND, comment: MARK }, gone, handMade], config),
      OWNER,
    );
    const removals = plan.changes.filter((change) => change.kind === DnsChangeKind.Delete);
    expect(removals.map((change) => [change.subject, change.hostname, change.recordId])).toEqual([
      ["record", "auth.staging.figentra.com", "rec-old"],
      ["ingress", "auth.staging.figentra.com", undefined],
    ]);
    // The hand-made hostname's rule stays; the declared hostname's rule is added.
    expect(plan.tunnels[0]?.config.ingress?.map((rule) => rule.hostname)).toEqual([
      "old.staging.figentra.com",
      "id.staging.figentra.com",
      undefined,
    ]);
  });

  it("refuses the rule on a locally managed tunnel or one whose last rule is no catch-all", () => {
    const local = planDns(hostsOf(), live([HAND], { source: "local", config: {} }), OWNER);
    expect(local.changes[1]).toMatchObject({ kind: DnsChangeKind.Refuse, subject: "ingress" });
    expect(local.changes[1]?.detail).toContain("managed locally (local)");

    const open = planDns(
      hostsOf(),
      live([HAND], {
        source: "cloudflare",
        config: { ingress: [{ hostname: "vault.figentra.com", service: "http://infisical:8080" }] },
      }),
      OWNER,
    );
    expect(open.changes[1]?.detail).toContain("the tunnel's last rule is no catch-all");
    expect(open.tunnels).toEqual([]);
  });

  it("keeps a person's note before the mark when adopting, and refuses one that leaves no room", () => {
    const noted = planDns(hostsOf(), live([{ ...HAND, comment: "ZITADEL login" }]), OWNER);
    expect(noted.changes[0]?.record?.comment).toBe(`ZITADEL login | ${MARK}`);

    const long = planDns(hostsOf(), live([{ ...HAND, comment: "x".repeat(80) }]), OWNER);
    expect(long.changes[0]).toMatchObject({ kind: DnsChangeKind.Refuse, subject: "record" });
  });
});
