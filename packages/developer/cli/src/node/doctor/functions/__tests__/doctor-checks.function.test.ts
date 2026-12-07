/**
 * Stackra file contract:
 * Purpose: unit tests of `doctorChecks` on a machine with nothing on `PATH` (not even `which`): a missing tool reads
 *          as missing rather than present, and no row's name, detail or fix sends a user to one organisation's
 *          repositories, scripts, secret paths or VPN product; a services workspace no longer needs the engine on
 *          `PATH` or in mise: doctor reports the delivered engine instead (V6, loop 1 step 8); the quick checks probe
 *          the lane's own ports (the gateway and the members' dev ports moved by lane × portStep), so lane 1 passes
 *          while lane 0 holds its ports; a Workers dev run (`docker: false`, STA-3294 Q10) gets no Docker row and no
 *          probe of the shared gateway port, so a second service starts beside one serving there, while the members'
 *          own dev ports are still probed; each Stackra scope the workspace installs from a registry gets its
 *          `<scope> scope mapped` row (a warning when the package manager cannot be asked), and a fresh workspace,
 *          which has no `.npmrc` yet, gets none (ADR 0453); a member's dev port held on 127.0.0.1 only reads as in
 *          use (STA-2794); the checklist opens with the supported-system line, a warning naming WSL 2 on native
 *          Windows (STA-2899), so `stackra doctor`, `stackra dev`'s quick check and `stackra create`'s machine check
 *          all name it before anything else runs; without mise (STA-3777), the node and pnpm on PATH are checked
 *          against the root package.json's `engines` and `packageManager`: when both meet them nothing fails and
 *          the `mise installed` warning says so and what mise adds; a node too old fails, and its row names the
 *          version needed; with mise installed the rows are as before and no version is asked.
 * Boundary: test only; `PATH` points at an empty temporary folder for the test's length, so every status command
 *           fails to start and nothing is installed or changed; the network probe is injected, so no host is
 *           contacted; only the service cases check Docker and the runtime's ports (busy or free, by number only);
 *           the lane and Workers cases each hold two high local ports for the test's length and free them after, and
 *           the loopback case holds one random port on 127.0.0.1 the same way; the Windows case sets the platform for
 *           one test and puts it back; the mise cases replace the PATH lookup and the `--version` answers with tables
 *           (`onPath`, `versionOf`), so no node, pnpm or mise is started.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-1952 spec FR-014 to FR-017; STA-2859; plan item A48;
 *                     ADR 0453 (decisions 4 and 10; STA-2900); STA-2794; STA-2899 (supported systems); STA-3777.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { createServer, type Server } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { REGISTRY_ORIGIN_DEFAULT } from "#node/constants/registry-origin-default.constant";
import { doctorChecks } from "#node/doctor/functions/doctor-checks.function";
import type { DoctorWorkspace } from "#node/doctor/types/doctor-workspace.type";
import type { HostProbe } from "#node/doctor/types/host-probe.type";

/** Text a user outside Figentra could not act on. */
const INTERNAL =
  /figentra\/secrets|figentra\/infra|\bwarp\b|one\.one\.one\.one|secrets-exec|owner's google/i;

/** The real `process.platform`, put back after a test that pretends to be Windows. */
const PLATFORM = Object.getOwnPropertyDescriptor(process, "platform") as PropertyDescriptor;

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
  Object.defineProperty(process, "platform", PLATFORM);
  if (savedPath === undefined) delete process.env["PATH"];
  else process.env["PATH"] = savedPath;
  rmSync(root, { recursive: true, force: true });
  rmSync(empty, { recursive: true, force: true });
});

describe("doctorChecks", () => {
  it("warns that mise is not installed when it is not on PATH, without needing which", async () => {
    const workspace: DoctorWorkspace = { manifests: [], scripts: {}, devPorts: [] };
    const results = await doctorChecks(root, workspace, { quick: true });
    // The supported-system line opens the checklist (STA-2899); mise comes right after it. mise is optional, so a
    // clean machine without it is warned, never stopped (STA-3765).
    expect(results[1]).toMatchObject({
      name: "mise installed",
      status: "warn",
      detail: "not on PATH: the app's mise.toml pins are not checked",
    });
  });

  // The engine versions a created app's root package.json carries (STA-3777).
  const appManifest = {
    engines: { node: ">=24.0.0", pnpm: ">=12.0.0" },
    packageManager: "pnpm@12.16.1",
  };

  it("warns, and continues, when mise is missing but node and pnpm meet the app's versions", async () => {
    const workspace: DoctorWorkspace = {
      manifests: [],
      scripts: {},
      devPorts: [],
      rootManifest: appManifest,
    };
    const versions = { node: "v24.11.0\n", pnpm: "12.16.1\n" };
    const results = await doctorChecks(
      root,
      workspace,
      { quick: true },
      { onPath: (command) => command !== "mise", versionOf: (tool) => versions[tool] },
    );
    const mise = results.find((result) => result.name === "mise installed");
    expect(mise).toMatchObject({ status: "warn" });
    expect(mise?.detail).toContain("Node.js 24.11.0 and pnpm 12.16.1");
    // The warning says what mise adds and how to install it.
    expect(mise?.fix).toMatch(/version mise\.toml pins/);
    expect(mise?.fix).toContain("https://mise.jdx.dev");
    expect(results.find((result) => result.name === "Node.js version")).toMatchObject({
      status: "ok",
      detail: "24.11.0",
    });
    expect(results.find((result) => result.name === "pnpm version")).toMatchObject({
      status: "ok",
      detail: "12.16.1",
    });
    // Nothing fails, so `stackra dev` starts.
    expect(results.filter((result) => result.status === "fail")).toEqual([]);
  });

  it("refuses when mise is missing and node is older than the app needs, naming the version", async () => {
    const workspace: DoctorWorkspace = {
      manifests: [],
      scripts: {},
      devPorts: [],
      rootManifest: appManifest,
    };
    const versions = { node: "v22.3.0", pnpm: "12.16.1" };
    const results = await doctorChecks(
      root,
      workspace,
      { quick: true },
      { onPath: (command) => command !== "mise", versionOf: (tool) => versions[tool] },
    );
    // mise itself only warns (STA-3765); the node row is what stops `stackra dev`.
    expect(results.find((result) => result.name === "mise installed")).toMatchObject({
      status: "warn",
      detail: "not on PATH: the app's mise.toml pins are not checked",
    });
    const node = results.find((result) => result.name === "Node.js version");
    expect(node).toMatchObject({
      status: "fail",
      detail: "found 22.3.0; the app needs >=24.0.0 (package.json engines.node)",
    });
    expect(node?.fix).toContain(">=24.0.0");
    expect(results.find((result) => result.name === "pnpm version")?.status).toBe("ok");
  });

  it("leaves the checks as they were when mise is installed: no version is asked", async () => {
    const workspace: DoctorWorkspace = {
      manifests: [],
      scripts: {},
      devPorts: [],
      rootManifest: appManifest,
    };
    // Each tool whose version was asked; mise being installed means none is.
    const asked: string[] = [];
    const versionOf = (tool: "node" | "pnpm"): string => {
      asked.push(tool);
      return "v24.11.0";
    };
    const results = await doctorChecks(
      root,
      workspace,
      { quick: true },
      { onPath: () => true, versionOf },
    );
    const names = results.map((result) => result.name);
    expect(names).toContain("mise tools");
    expect(names).not.toContain("mise installed");
    expect(names).not.toContain("Node.js version");
    expect(names).not.toContain("pnpm version");
    expect(asked).toEqual([]);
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

  it("leaves Docker and the shared gateway port out of a Workers dev run, keeping the members' ports (STA-3294)", async () => {
    // A first Workers service serves on the gateway port 47_150; the member's own dev port 47_160 is held too.
    const workspace: DoctorWorkspace = {
      manifests: [{ stackra: { tier: "service" } }],
      scripts: {},
      devPorts: [47_160],
      runway: { environments: { dev: { infra: { gateway: { port: 47_150 } } } } },
    };
    const held: Server[] = [];
    for (const port of [47_150, 47_160]) {
      const server = createServer();
      await new Promise<void>((resolve) => {
        server.listen(port, resolve);
      });
      held.push(server);
    }
    try {
      const results = await doctorChecks(root, workspace, { quick: true, docker: false });
      expect(results.some((result) => result.name === "Docker engine running")).toBe(false);
      expect(results.find((result) => result.name === "dev ports free")).toMatchObject({
        status: "fail",
        detail: "in use: 47160",
      });
      // The engine run still probes both.
      const engine = await doctorChecks(root, workspace, { quick: true });
      expect(engine.find((result) => result.name === "dev ports free")).toMatchObject({
        detail: "in use: 47150, 47160",
      });
    } finally {
      for (const server of held)
        await new Promise<void>((resolve) => {
          server.close(() => resolve());
        });
    }
  });

  it("adds a scope mapping row per Stackra scope installed from a registry, and none for a fresh workspace (ADR 0453)", async () => {
    const workspace: DoctorWorkspace = {
      manifests: [
        {
          dependencies: { "@stackra/app": "catalog:stackra", "@stackra-pro/ui": "catalog:stackra" },
        },
      ],
      scripts: {},
      devPorts: [],
    };
    const results = await doctorChecks(root, workspace, {}, { probe });
    const rows = results.filter((result) => result.name.endsWith(" scope mapped"));
    expect(rows.map((row) => row.name)).toEqual([
      "@stackra scope mapped",
      "@stackra-pro scope mapped",
    ]);
    // pnpm is not on PATH, so the config cannot be read: a warning that names the line, never a pass.
    for (const row of rows) {
      expect(row.status).toBe("warn");
      expect(row.detail).toBe("could not read the package manager's config");
      // The line names the default origin (STA-2892 moved it to the figentra.com host), read from the constant so a
      // host move never needs this test edited.
      expect(row.fix?.endsWith(`:registry=${REGISTRY_ORIGIN_DEFAULT}`), row.fix).toBe(true);
    }
    const fresh = await doctorChecks(root, workspace, { fresh: true }, { probe });
    expect(fresh.some((result) => result.name.endsWith(" scope mapped"))).toBe(false);
    // A workspace member is not read from a registry, so its scope gets no row.
    const linked = await doctorChecks(
      root,
      {
        manifests: [{ dependencies: { "@stackra/app": "workspace:*" } }],
        scripts: {},
        devPorts: [],
      },
      {},
      { probe },
    );
    expect(linked.some((result) => result.name.endsWith(" scope mapped"))).toBe(false);
  });

  it("reads a member's dev port held on 127.0.0.1 only as in use (STA-2794)", async () => {
    // A dev server such as Vite binds one loopback address; a wildcard bind beside it succeeds on macOS.
    const server = createServer();
    const port = await new Promise<number>((resolve) => {
      server.listen({ port: 0, host: "127.0.0.1" }, () => {
        const address = server.address();
        resolve(typeof address === "object" && address !== null ? address.port : 0);
      });
    });
    const workspace: DoctorWorkspace = { manifests: [], scripts: {}, devPorts: [port] };
    try {
      const results = await doctorChecks(root, workspace, { quick: true });
      expect(results.find((result) => result.name === "dev ports free")).toMatchObject({
        status: "fail",
        detail: `in use: ${port}`,
      });
    } finally {
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
      });
    }
  });

  it("opens with a warning naming WSL 2 on native Windows", async () => {
    Object.defineProperty(process, "platform", { ...PLATFORM, value: "win32" });
    const workspace: DoctorWorkspace = { manifests: [], scripts: {}, devPorts: [] };
    const [first] = await doctorChecks(root, workspace, { quick: true });
    expect(first).toMatchObject({ name: "supported system", status: "warn" });
    expect(first?.fix).toContain("wsl --install");
  });

  it("opens with the supported-system line on this machine too", async () => {
    const workspace: DoctorWorkspace = { manifests: [], scripts: {}, devPorts: [] };
    const results = await doctorChecks(root, workspace, { quick: true });
    expect(results.map((result) => result.name).slice(0, 2)).toEqual([
      "supported system",
      "mise installed",
    ]);
  });
});
