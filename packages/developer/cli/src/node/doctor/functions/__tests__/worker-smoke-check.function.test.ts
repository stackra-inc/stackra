/**
 * Stackra file contract:
 * Purpose: unit tests of `workerSmokeCheck`, the 0.34.0 upgrade hint `Worker smoke checks`: no row without Worker
 *          members (no runway, no targets, an empty members map), `ok` when every member has a smoke check, and a
 *          warning that names each member with a missing or empty `smoke` list, never fails, prints no smoke URL or
 *          bearer variable, names no vendor tool, and sits under the Repo heading; and `doctorChecks` adds the row in
 *          a full run and leaves it out of the quick checks `stackra dev` runs.
 * Boundary: test only; pure inputs, except the `doctorChecks` cases, which point `PATH` at an empty temporary folder
 *           for the test's length (so no status command starts and nothing is installed) and inject the network probe
 *           (so no host is contacted).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0352 (decision 3: the provider verify); STA-2786 (the Worker
 *                     version proof); STA-2877 (launch items A27 and E7).
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { doctorChecks } from "#node/doctor/functions/doctor-checks.function";
import { doctorGroup } from "#node/doctor/functions/doctor-group.function";
import { workerSmokeCheck } from "#node/doctor/functions/worker-smoke-check.function";
import type { DoctorWorkspace } from "#node/doctor/types/doctor-workspace.type";
import type { HostProbe } from "#node/doctor/types/host-probe.type";

/** The row's name, as `stackra doctor` prints it. */
const WORKER_SMOKE_CHECK_NAME = "Worker smoke checks";

/** A network on which no host answers. */
const probe = async (hosts: readonly string[]): Promise<HostProbe[]> =>
  hosts.map((host) => ({ host, address: "", ok: false }));

/** A root runway with these Worker members. */
const runwayWith = (members: Record<string, unknown>): unknown => ({
  version: 3,
  targets: { "cloudflare-workers": { compatibilityDate: "2026-10-01", members } },
});

describe("workerSmokeCheck", () => {
  it("adds no row when the runway deploys no Worker", () => {
    expect(workerSmokeCheck(undefined)).toBeUndefined();
    expect(workerSmokeCheck({ version: 3 })).toBeUndefined();
    expect(workerSmokeCheck({ targets: { npm: { access: "public" } } })).toBeUndefined();
    expect(workerSmokeCheck(runwayWith({}))).toBeUndefined();
    expect(
      workerSmokeCheck({ targets: { "cloudflare-workers": { members: [] } } }),
    ).toBeUndefined();
  });

  it("is ok when every member has a smoke check", () => {
    const result = workerSmokeCheck(
      runwayWith({
        web: { path: "apps/web", smoke: [{ url: "https://web.example.com/" }] },
        docs: {
          path: "apps/docs",
          versionProof: "route",
          smoke: [{ url: "https://docs.example.com/" }],
        },
      }),
    );
    expect(result).toEqual({ name: WORKER_SMOKE_CHECK_NAME, status: "ok" });
  });

  it("warns with each member whose smoke list is missing or empty, in runway order", () => {
    const result = workerSmokeCheck(
      runwayWith({
        web: { path: "apps/web" },
        docs: { path: "apps/docs", smoke: [{ url: "https://docs.example.com/" }] },
        static: { path: "workers/static", smoke: [] },
        odd: { path: "workers/odd", smoke: "https://odd.example.com/" },
      }),
    );
    expect(result?.status).toBe("warn");
    expect(result?.name).toBe("Worker smoke checks");
    expect(result?.detail).toBe(
      "no smoke check: web, static, odd (from 0.34.0 a Worker deploy without one is refused)",
    );
    expect(result?.fix).toMatch(/targets\.cloudflare-workers\.members\.<key>/);
    expect(result?.fix).toMatch(/x-stackra-version/);
    expect(result?.fix).toMatch(/versionProof: route/);
    expect(result?.fix).toMatch(/Upgrade to 0\.34/);
  });

  it("prints no smoke URL or bearer variable and names no vendor tool", () => {
    const result = workerSmokeCheck(
      runwayWith({
        web: { path: "apps/web" },
        api: {
          path: "apps/api",
          smoke: [{ url: "https://secret-host.example.com/", bearer: "SMOKE_TOKEN" }],
        },
      }),
    );
    const text = `${result?.detail ?? ""} ${result?.fix ?? ""}`;
    expect(text).not.toMatch(/secret-host|SMOKE_TOKEN/);
    expect(text).not.toMatch(/encore|wrangler/i);
    expect(result?.detail).not.toMatch(/\bapi\b/);
  });

  it("never fails and sits under Repo", () => {
    const result = workerSmokeCheck(runwayWith({ web: { path: "apps/web" } }));
    expect(result?.status).not.toBe("fail");
    expect(doctorGroup(WORKER_SMOKE_CHECK_NAME)).toBe("Repo");
  });
});

describe("doctorChecks and the Worker smoke row", () => {
  let root: string;
  let empty: string;
  let savedPath: string | undefined;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "stackra-doctor-worker-root-"));
    empty = mkdtempSync(join(tmpdir(), "stackra-doctor-worker-path-"));
    savedPath = process.env["PATH"];
    process.env["PATH"] = empty;
  });

  afterEach(() => {
    if (savedPath === undefined) delete process.env["PATH"];
    else process.env["PATH"] = savedPath;
    rmSync(root, { recursive: true, force: true });
    rmSync(empty, { recursive: true, force: true });
  });

  const workspace: DoctorWorkspace = {
    manifests: [],
    scripts: {},
    runway: runwayWith({ web: { path: "apps/web" } }),
    devPorts: [],
  };

  it("adds the warning in a full run", async () => {
    const results = await doctorChecks(root, workspace, { fresh: true }, { probe });
    expect(results.find((row) => row.name === WORKER_SMOKE_CHECK_NAME)).toMatchObject({
      status: "warn",
    });
  });

  it("leaves it out of the quick checks", async () => {
    const results = await doctorChecks(root, workspace, { quick: true }, { probe });
    expect(results.some((row) => row.name === WORKER_SMOKE_CHECK_NAME)).toBe(false);
  });
});
