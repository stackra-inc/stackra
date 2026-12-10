/**
 * Stackra file contract:
 * Purpose: unit tests of `RunwayDnsCommand` on the console (STA-3856): `runway dns plan staging` reads the
 *          repository's root runway and prints the adopt and create lines of `id.staging.figentra.com` without writing;
 *          `apply` writes through the ports; `drift` exits 1 before the apply and 0 after; an unknown action and a
 *          missing environment are refused.
 * Boundary: test only; a temporary repository on disk and the memory drivers, so nothing reaches Cloudflare and no
 *           DNS is applied anywhere.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0506 (decision 8); STA-3856.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runCommandForTest } from "@stackra/console/testing";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import {
  TUNNEL_ID,
  TUNNEL_TARGET,
  ZONE_ID,
  opsTunnelConfig,
} from "#core/functions/__tests__/fixtures/tunnel-runway.fixture";
import { RunwayDnsCommand } from "#node/commands/runway-dns.command";
import { MemoryDnsRecordsDriver } from "#node/drivers/memory-dns-records.driver";
import { MemoryTunnelConfigsDriver } from "#node/drivers/memory-tunnel-configs.driver";

/** The root runway as a product repository would write the ZITADEL host. */
const ROOT = `version: 3
project: figentra
environments:
  staging: {}
providers:
  cloudflare:
    accountId: d861f9ac9df28b7f0b1298cc0c89bc9d
    zones:
      figentra.com: ${ZONE_ID}
    tunnels:
      ops-figentra:
        id: ${TUNNEL_ID}
        hostnames:
          - hostname: id.staging.figentra.com
            service: http://zitadel:8080
            environments: [staging]
            originRequest:
              http2Origin: true
`;

let repository = "";

beforeEach(() => {
  repository = mkdtempSync(join(tmpdir(), "runway-dns-command-"));
  writeFileSync(join(repository, "pnpm-workspace.yaml"), "packages: []\n");
  writeFileSync(join(repository, "runway.yaml"), ROOT);
});

afterEach(() => rmSync(repository, { recursive: true, force: true }));

/** The memory ports: the owner's CNAME and the tunnel's configuration. */
function ports() {
  const records = new MemoryDnsRecordsDriver();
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

/** Runs the command over `given`. */
async function run(argv: readonly string[], given = ports()) {
  class Dns extends RunwayDnsCommand {
    override ports = given;
  }
  const result = await runCommandForTest([Dns], ["dns", ...argv], { cwd: repository });
  return { result, output: result.stdout + result.stderr, ...given };
}

describe(RunwayDnsCommand, () => {
  it("plans from the repository's runway and writes nothing", async () => {
    const { result, output, records, tunnels } = await run(["plan", "staging"]);
    expect(result.exitCode).toBe(0);
    expect(output).toContain(
      `adopt  record  CNAME id.staging.figentra.com → ${TUNNEL_TARGET} (proxied): identical record made outside Runway`,
    );
    expect(output).toContain(
      "create ingress id.staging.figentra.com → http://zitadel:8080 (http2Origin) on tunnel ops-figentra, before the catch-all http_status:404",
    );
    expect([records.calls, tunnels.calls]).toEqual([[], []]);
  });

  it("applies, after which drift is clean", async () => {
    const given = ports();
    expect((await run(["drift", "staging"], given)).result.exitCode).toBe(1);
    const applied = await run(["apply", "staging"], given);
    expect(applied.result.exitCode).toBe(0);
    expect([...given.tunnels.calls, ...given.records.calls]).toEqual([
      `write ${TUNNEL_ID}`,
      "update rec-owner",
    ]);
    expect((await run(["drift", "staging"], given)).result.exitCode).toBe(0);
  });

  it("refuses an unknown action and a missing environment", async () => {
    expect((await run(["destroy", "staging"])).output).toContain(
      "expected one of plan, apply, drift, status",
    );
    expect((await run(["plan"])).output).toContain("environment: is required");
  });
});
