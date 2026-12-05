/**
 * Stackra file contract:
 * Purpose: unit tests of `doctorChecks` on a machine with nothing on `PATH` (not even `which`): a missing tool reads
 *          as missing rather than present, and no row's name, detail or fix sends a user to one organisation's
 *          repositories, scripts, secret paths or VPN product; a services workspace no longer needs the engine on
 *          `PATH` or in mise: doctor reports the delivered engine instead (V6, loop 1 step 8); the quick checks probe
 *          the lane's own ports (the gateway and the members' dev ports moved by lane × portStep), so lane 1 passes
 *          while lane 0 holds its ports; with `postgres` (`stackra dev --postgres`, STA-3294) a services workspace
 *          gets "dev Postgres reachable" instead of the Docker row, failing with the server named without its user
 *          part when nothing answers there.
 * Boundary: test only; `PATH` points at an empty temporary folder for the test's length, so every status command
 *           fails to start and nothing is installed or changed; the network probe is injected, so no host is
 *           contacted; only the service case checks Docker and the runtime's ports (busy or free, by number only); the
 *           lane case holds two high local ports itself for the test's length and frees them after.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-1952 spec FR-014 to FR-017; STA-2859; plan item A48; STA-3294
 *                     (question 10).
 */
import { mkdtempSync, rmSync } from "node:fs";
import { createServer, type Server } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { parseDevPostgresUrl } from "#node/dev-postgres/functions/parse-dev-postgres-url.function";
import { doctorChecks } from "#node/doctor/functions/doctor-checks.function";
import type { DoctorWorkspace } from "#node/doctor/types/doctor-workspace.type";
import type { HostProbe } from "#node/doctor/types/host-probe.type";

/** Text a user outside Figentra could not act on. */
const INTERNAL =
  /figentra\/secrets|figentra\/infra|\bwarp\b|one\.one\.one\.one|secrets-exec|owner's google/i;

/** A network on which no host answers. */
const probe = async (hosts: readonly string[]): Promise<HostProbe[]> =>
  hosts.map((host) => ({ host, address: "", ok: false }));

let root: string;
let empty: string;
let savedPath: string | undefined;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-doctor-root-"));
  empty = mkdtempSync(join(tmpdir(), "stackra-doctor-path-"));
  savedPath = process.env["PATH"];
  process.env["PATH"] = empty;
});

afterEach(() => {
  if (savedPath === undefined) delete process.env["PATH"];
  else process.env["PATH"] = savedPath;
  rmSync(root, { recursive: true, force: true });
  rmSync(empty, { recursive: true, force: true });
});

describe("doctorChecks", () => {
  it("reports mise as not installed when it is not on PATH, without needing which", async () => {
    const workspace: DoctorWorkspace = { manifests: [], scripts: {}, devPorts: [] };
    const results = await doctorChecks(root, workspace, { quick: true });
    expect(results[0]).toMatchObject({
      name: "mise installed",
      status: "fail",
      detail: "not on PATH",
    });
  });

  it("gives advice any user can follow: no internal repository, script, secret path or VPN product", async () => {
    const workspace: DoctorWorkspace = {
      manifests: [{ dependencies: { "@figentra/os-console": "^3.0.0", "@stackra/cli": "^1.0.0" } }],
      scripts: { "agents:check": "stackra agents check", secrets: "node secrets-exec.mjs" },
      devPorts: [],
    };
    const results = await doctorChecks(root, workspace, { fresh: true }, { probe });
    const names = results.map((result) => result.name);
    expect(names).toEqual(
      expect.arrayContaining([
        "network",
        "@figentra registry readable",
        "sops CLI",
        "Google login for sops",
        "secrets checkout",
      ]),
    );
    expect(results.find((result) => result.name === "network")?.status).toBe("fail");
    for (const result of results)
      expect(`${result.name} ${result.detail ?? ""} ${result.fix ?? ""}`).not.toMatch(INTERNAL);
  });

  it("reports the delivered engine for a services workspace, never an engine CLI on PATH", async () => {
    const workspace: DoctorWorkspace = {
      manifests: [{ stackra: { tier: "service" } }],
      scripts: {},
      devPorts: [],
    };
    const cache = mkdtempSync(join(tmpdir(), "stackra-doctor-engine-"));
    const saved = process.env["STACKRA_ENGINE_CACHE"];
    process.env["STACKRA_ENGINE_CACHE"] = cache;
    try {
      const results = await doctorChecks(root, workspace, { fresh: true }, { probe });
      const names = results.map((result) => result.name);
      expect(names).not.toContain("encore CLI");
      expect(names).not.toContain("service runtime CLI");
      expect(names).toEqual(
        expect.arrayContaining(["engine (pinned 1.58.10)", "other engines on this machine"]),
      );
      // Not downloaded yet is a warning: `stackra dev` fetches it on first use.
      expect(results.find((result) => result.name === "engine (pinned 1.58.10)")?.status).toBe(
        "warn",
      );
    } finally {
      if (saved === undefined) delete process.env["STACKRA_ENGINE_CACHE"];
      else process.env["STACKRA_ENGINE_CACHE"] = saved;
      rmSync(cache, { recursive: true, force: true });
    }
  });

  it("skips the Docker row for --postgres and checks that server instead (STA-3294)", async () => {
    const workspace: DoctorWorkspace = {
      manifests: [{ stackra: { tier: "service" } }],
      scripts: {},
      devPorts: [],
      runway: { environments: { dev: { infra: { gateway: { port: 47_150 } } } } },
    };
    const postgres = parseDevPostgresUrl("postgresql://postgres:pg-pw@127.0.0.1:55433/postgres");
    const asked: string[] = [];
    const reach = (up: boolean) => async (host: string, port: number) => {
      asked.push(`${host}:${port}`);
      return up;
    };
    const up = await doctorChecks(
      root,
      workspace,
      { quick: true, postgres },
      { reach: reach(true) },
    );
    const names = up.map((result) => result.name);
    expect(names).not.toContain("Docker engine running");
    expect(up.find((result) => result.name === "dev Postgres reachable")?.status).toBe("ok");
    expect(asked).toEqual(["127.0.0.1:55433"]);
    const down = await doctorChecks(
      root,
      workspace,
      { quick: true, postgres },
      { reach: reach(false) },
    );
    const row = down.find((result) => result.name === "dev Postgres reachable");
    expect(row).toMatchObject({
      status: "fail",
      detail: "nothing answers at postgresql://127.0.0.1:55433/postgres",
    });
    expect(JSON.stringify(down)).not.toContain("pg-pw");
    // Without --postgres the same workspace still checks Docker (here: no docker CLI on the empty PATH).
    const docker = await doctorChecks(root, workspace, { quick: true });
    expect(docker.map((result) => result.name)).toContain("Docker engine running");
  });

  it("probes the lane's own ports, so lane 1 starts while lane 0 runs (A48)", async () => {
    // Lane 0 of this workspace listens on the gateway 47_110 and a member's dev port 47_130; lane 1 moves both by 10.
    const workspace: DoctorWorkspace = {
      manifests: [{ stackra: { tier: "service" } }],
      scripts: {},
      devPorts: [47_130],
      runway: {
        environments: { dev: { lanes: { portStep: 10 }, infra: { gateway: { port: 47_110 } } } },
      },
    };
    const held: Server[] = [];
    for (const port of [47_110, 47_130]) {
      const server = createServer();
      await new Promise<void>((resolve) => {
        server.listen(port, resolve);
      });
      held.push(server);
    }
    try {
      const row = async (lane: number) =>
        (await doctorChecks(root, workspace, { quick: true, lane })).find(
          (result) => result.name === "dev ports free",
        );
      expect(await row(0)).toMatchObject({ status: "fail", detail: "in use: 47110, 47130" });
      expect(await row(1)).toMatchObject({ status: "ok" });
    } finally {
      for (const server of held)
        await new Promise<void>((resolve) => {
          server.close(() => resolve());
        });
    }
  });
});
