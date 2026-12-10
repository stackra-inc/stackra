/**
 * Stackra file contract:
 * Purpose: unit tests of `runDns` (STA-3856) over the memory drivers: `plan` prints the adopt and create lines of the
 *          `id.staging.figentra.com` case and writes nothing; `apply` writes the tunnel configuration before the
 *          record and a second apply writes nothing; `drift` exits 1 until applied; `status` gives one row per
 *          hostname; a refusal stops `apply` before any write; a production apply needs the owner's confirmation; a
 *          runway with no tunnels calls no port; a `ref:` zone is looked up by name.
 * Boundary: test only; memory ports, no Cloudflare, no DNS applied anywhere.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3856.
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { parseRunway } from "#core/functions/parse-runway.function";
import type { RootRunway } from "#core/types/root-runway.type";
import {
  ID_STAGING,
  TUNNEL_ID,
  TUNNEL_TARGET,
  ZONE_ID,
  opsTunnelConfig,
  tunnelRunway,
} from "#core/functions/__tests__/fixtures/tunnel-runway.fixture";
import { MemoryDnsRecordsDriver } from "#node/drivers/memory-dns-records.driver";
import { MemoryTunnelConfigsDriver } from "#node/drivers/memory-tunnel-configs.driver";
import { runDns } from "#node/functions/run-dns.function";
import type { DnsAction } from "#node/types/dns-action.type";

/** The memory ports a test hands the run. */
type Ports = { records: MemoryDnsRecordsDriver; tunnels: MemoryTunnelConfigsDriver };

/** The memory ports with the owner's hand-made CNAME and the tunnel's configuration of 9 Dec. */
function ports(): Ports {
  const records = Object.assign(new MemoryDnsRecordsDriver(), {
    zones: { "figentra.com": ZONE_ID },
  });
  records.seed({
    zoneId: ZONE_ID,
    id: "rec-owner",
    name: "id.staging.figentra.com",
    type: "CNAME",
    content: TUNNEL_TARGET,
    proxied: true,
  });
  const tunnels = new MemoryTunnelConfigsDriver();
  tunnels.configs.set(TUNNEL_ID, opsTunnelConfig());
  return { records, tunnels };
}

/** One run of `action` in `environment`, its lines collected. */
async function run(
  action: DnsAction,
  given: Ports = ports(),
  options: { runway?: RootRunway; environment?: string; confirm?: string } = {},
) {
  const lines: string[] = [];
  const report = await runDns({
    action,
    root: "/nowhere",
    environment: options.environment ?? "staging",
    runway: options.runway ?? tunnelRunway(),
    ...(options.confirm === undefined ? {} : { confirm: options.confirm }),
    log: (line) => lines.push(line),
    ports: given,
    env: {},
  });
  return { report, lines, ...given };
}

describe("runDns", () => {
  it("plans the adoption and the rule and writes nothing", async () => {
    const { report, lines, records, tunnels } = await run("plan");
    expect(lines).toEqual([
      `adopt  record  CNAME id.staging.figentra.com → ${TUNNEL_TARGET} (proxied): identical record made outside Runway; Runway marks it "managed-by: runway figentra/staging" and changes nothing else`,
      "create ingress id.staging.figentra.com → http://zitadel:8080 (http2Origin) on tunnel ops-figentra, before the catch-all http_status:404",
      "dns staging: 1 create, 1 adopt",
    ]);
    expect(report.exitCode).toBe(0);
    expect([records.calls, tunnels.calls]).toEqual([[], []]);
  });

  it("applies the rule before the record, then finds nothing to do", async () => {
    const given = ports();
    const first = await run("apply", given);
    expect([...given.tunnels.calls, ...given.records.calls]).toEqual([
      `write ${TUNNEL_ID}`,
      "update rec-owner",
    ]);
    expect(first.report.applied).toBe(2);
    expect(first.lines.slice(-3)).toEqual([
      "applied: create ingress id.staging.figentra.com",
      "applied: adopt record id.staging.figentra.com",
      "dns staging: 2 change(s) applied",
    ]);
    // The record is the owner's, marked; nothing else about it changed.
    expect(given.records.records.get("rec-owner")).toEqual({
      zoneId: ZONE_ID,
      id: "rec-owner",
      name: "id.staging.figentra.com",
      type: "CNAME",
      content: TUNNEL_TARGET,
      proxied: true,
      comment: "managed-by: runway figentra/staging",
    });
    expect(given.tunnels.configs.get(TUNNEL_ID)?.config.ingress).toEqual([
      { hostname: "vault.figentra.com", service: "http://infisical:8080" },
      {
        hostname: "id.staging.figentra.com",
        service: "http://zitadel:8080",
        originRequest: { http2Origin: true },
      },
      { service: "http_status:404" },
    ]);

    const second = await run("apply", given);
    expect(second.report.applied).toBe(0);
    expect([...given.tunnels.calls, ...given.records.calls]).toHaveLength(2);
  });

  it("reports drift until applied, and one status row per hostname", async () => {
    const given = ports();
    expect((await run("drift", given)).report.exitCode).toBe(1);
    expect((await run("status", given)).lines).toEqual([
      "id.staging.figentra.com: record adopt, ingress create",
    ]);
    await run("apply", given);
    const after = await run("drift", given);
    expect(after.report.exitCode).toBe(0);
    expect(after.lines).toEqual(["dns staging: no drift"]);
  });

  it("refuses the whole apply before any write when one line is refused", async () => {
    const given = ports();
    given.records.seed({
      zoneId: ZONE_ID,
      name: "id.staging.figentra.com",
      type: "AAAA",
      content: "100::",
      proxied: true,
    });
    await expect(run("apply", given)).rejects.toThrow(RunwayInvalidError);
    expect([given.records.calls, given.tunnels.calls]).toEqual([[], []]);
  });

  it("needs the owner's confirmation for a production apply", async () => {
    const runway = tunnelRunway([
      { ...ID_STAGING, hostname: "id.figentra.com", environments: ["production"] },
    ]);
    await expect(run("apply", ports(), { runway, environment: "production" })).rejects.toThrow(
      "a production apply needs --confirm figentra-production",
    );
    const confirmed = await run("apply", ports(), {
      runway,
      environment: "production",
      confirm: "figentra-production",
    });
    expect(confirmed.report.applied).toBe(2);
  });

  it("calls no port for a runway with no tunnels", async () => {
    const runway = parseRunway("root", {
      version: 3,
      project: "figentra",
      environments: { staging: {} },
    });
    const refusing = {
      records: new Proxy(new MemoryDnsRecordsDriver(), {
        get: () => {
          throw new Error("no port call expected");
        },
      }),
      tunnels: new MemoryTunnelConfigsDriver(),
    };
    const { report, lines } = await run("apply", refusing, { runway });
    expect(report.applied).toBe(0);
    expect(lines).toEqual([
      "dns staging: no tunnel hostname declared (providers.cloudflare.tunnels)",
    ]);
  });

  it("looks a ref: zone up by name", async () => {
    const { report } = await run("plan", ports(), {
      runway: tunnelRunway([ID_STAGING], "ref:cloudflare.zones.figentraCom"),
    });
    expect(report.plan.changes[0]?.kind).toBe("adopt");
  });
});
