/**
 * Stackra file contract:
 * Purpose: unit tests of `stackra deploy` without `--product`: it refuses a missing environment or an unknown kind,
 *          prints each target's plan on a dry run (with the Worker members `--member` names), and hands Runway's
 *          `deploy()` the commit, every provider (`cloudflare-wfp`, then `compose` last) and the kind filter, then reports each
 *          record; named Worker members skip the product publish. With `secrets.sync: on-deploy` it syncs the secrets
 *          first when services ship to `encore-cloud` (from the job's environment; `--from-env` is accepted and
 *          ignored), stops if the sync fails, and skips it when the services ship to `compose` (STA-3273). The
 *          Figentra Data step (STA-3842) runs first whenever services or Workers ship, after the approval: its targets
 *          lead the summary, a step that stops ships nothing (no sync, no target), `--confirm` is taken only as
 *          `<project>-<environment>`, and a dry run plans it first and fails on a refused data plan. The vault stage
 *          (STA-3858) runs before the data step whenever services or Workers ship: a blocked copy stops the deploy
 *          before the data step, the sync and every target, and a dry run lists it first.
 * Boundary: test only; Runway's `readRunway`, `readRunways`, `syncSecrets`, `deployVault`, `deployData`, `deploy` and `fileDeployLock`
 *           are mocked, nothing is deployed. The lock is a stand-in, never the host's lock folder: the real one is a
 *           file shared by every run on the box (and by `stackra promote`'s tests), and a second holder of it exited 1.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0352 (decisions 1 and 3); STA-1921; STA-606; ADR 0542
 *                     (amendment of 2026-12-08); STA-3858.
 */
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { deploy } from "@stackra/runway";
import type { DeployLock, RootRunway } from "@stackra/runway";
import {
  deployData,
  deployVault,
  fileDeployLock,
  proveRunner,
  readRunway,
  readRunways,
  syncSecrets,
} from "@stackra/runway/node";
import type { DeployDataOutcome } from "@stackra/runway/node";
import { vi } from "vitest";

import { CliUsageError } from "#node/errors/cli-usage.error";
import { captureIo } from "#node/functions/capture-io.function";
import { probeHosts } from "#node/doctor/functions/probe-hosts.function";
import { runDeployProduct } from "#node/product/functions/run-deploy-product.function";
import { runProdWatch } from "#node/prod-watch/functions/run-prod-watch.function";
import { runRunwayDeploy } from "#node/runway-deploy/functions/run-runway-deploy.function";
import type { CliContext } from "#node/types/cli-context.type";

vi.mock("@stackra/runway", async (original) => ({
  ...(await original<Record<string, unknown>>()),
  deploy: vi.fn(),
}));

vi.mock("@stackra/runway/node", async (original) => ({
  ...(await original<Record<string, unknown>>()),
  readRunway: vi.fn(),
  readRunways: vi.fn(),
  syncSecrets: vi.fn(),
  deployData: vi.fn(),
  deployVault: vi.fn(),
  proveRunner: vi.fn(),
  fileDeployLock: vi.fn(),
}));

vi.mock("#node/doctor/functions/probe-hosts.function", () => ({ probeHosts: vi.fn() }));

vi.mock("#node/product/functions/run-deploy-product.function", () => ({
  runDeployProduct: vi.fn(),
}));

vi.mock("#node/prod-watch/functions/run-prod-watch.function", () => ({
  runProdWatch: vi.fn(),
}));

const SHA = "c".repeat(40);

const ROOT = {
  project: "core",
  environments: { production: { destinations: { web: "cloudflare-workers", docs: "fumadocs" } } },
  targets: {
    "cloudflare-workers": {
      members: { static: { path: "workers/static" }, registry: { path: "workers/registry" } },
    },
    fumadocs: { outputDir: ".stackra/site/build/client" },
  },
} as unknown as RootRunway;

/** ROOT with production's services shipping to `services`, and `secrets.sync: on-deploy`. */
const syncing = (services: string) =>
  ({
    ...ROOT,
    environments: {
      production: {
        destinations: { ...ROOT.environments["production"]?.destinations, services },
      },
    },
    secrets: { sync: "on-deploy" },
  }) as RootRunway;

const run = (values: CliContext["values"]) => {
  const { io, output } = captureIo();
  const code = runRunwayDeploy({
    cwd: ".",
    io,
    values,
    positionals: [],
    rest: [],
    cli: async () => 0,
  });
  return { code, output };
};

/** ROOT with the production watch `prodWatch` declared (STA-3695). */
const watched = (prodWatch: Record<string, unknown>) =>
  ({ ...ROOT, observability: { prodWatch } }) as unknown as RootRunway;

/** One data target's outcome, as the data step answers it. */
const dataOutcome = (status: DeployDataOutcome["status"], detail: string): DeployDataOutcome => ({
  target: "production/data/eu-main",
  cluster: "eu-main",
  resources: ["main-db"],
  status,
  detail,
});

/** A deploy lock nobody holds: it runs the work. */
const FREE: DeployLock = {
  tryWith: async (_key, _ttl, work) => {
    await work();
    return true;
  },
};

beforeEach(() => {
  vi.mocked(fileDeployLock).mockReset().mockReturnValue(FREE);
  vi.mocked(probeHosts).mockReset().mockResolvedValue([]);
  vi.mocked(runDeployProduct).mockReset().mockResolvedValue(0);
  vi.mocked(runProdWatch).mockReset().mockResolvedValue(0);
  vi.mocked(readRunway).mockReset().mockReturnValue(ROOT);
  vi.mocked(readRunways)
    .mockReset()
    .mockReturnValue({ root: ROOT, members: [] } as never);
  vi.mocked(syncSecrets).mockReset().mockResolvedValue();
  // A root runway without figentra-data resources has no data target.
  vi.mocked(deployData).mockReset().mockResolvedValue({ outcomes: [] });
  vi.mocked(deployVault).mockReset().mockResolvedValue({ changes: [] });
  // As on a workstation: no OIDC token proves an approval.
  vi.mocked(proveRunner)
    .mockReset()
    .mockRejectedValue(new Error("no GitHub OIDC token can be requested here"));
  vi.mocked(deploy)
    .mockReset()
    .mockResolvedValue([
      {
        record: { target: "production/web", sha: SHA, reference: "static=v1" },
        report: { status: "up" },
      },
    ] as never);
});

// A test that configures the engine-cloud app id sets it in the environment; it never leaks into the next one.
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("runRunwayDeploy", () => {
  it("refuses a missing environment and an unknown kind", async () => {
    await expect(run({}).code).rejects.toThrow(CliUsageError);
    await expect(run({ env: "production", kind: "workers" }).code).rejects.toThrow(
      /unknown --kind workers/,
    );
  });

  it("prints the plan of each target of the kind on a dry run", async () => {
    const { code, output } = run({
      env: "production",
      kind: "web",
      member: "static",
      sha: SHA,
      "dry-run": true,
    });
    expect(await code).toBe(0);
    expect(output()).toBe(
      [
        "production/web → cloudflare-workers",
        "  .$ pnpm turbo run build --filter=./workers/static",
        `  workers/static$ pnpm exec wrangler versions upload --message ${SHA}`,
        // Staged at 0% beside the version serving for its smoke, then moved (STA-2786).
        `  workers/static$ pnpm exec wrangler versions deploy $SERVING@100 $VERSION@0 --message ${SHA} (0% smoke) --yes`,
        `  workers/static$ pnpm exec wrangler versions deploy $VERSION@100 --message ${SHA} --yes`,
        "",
      ].join("\n"),
    );
    expect(deploy).not.toHaveBeenCalled();
  });

  it("deploys the commit through every provider with the kind filter", async () => {
    // The engine-cloud app id is configuration from the job's environment, never the runway file (0.34.0).
    vi.stubEnv("STACKRA_RUNWAY_ENCORE_APP", "core-app");
    const { code, output } = run({ env: "production", kind: "web", sha: SHA });
    expect(await code).toBe(0);
    const [root, environment, sha, providers, kinds] = vi.mocked(deploy).mock.calls[0] ?? [];
    expect([root, environment, sha, kinds]).toEqual([ROOT, "production", SHA, ["web"]]);
    expect(providers?.map((provider) => provider.destination)).toEqual([
      "encore-cloud",
      "eas",
      "fumadocs",
      "static-site",
      "cloudflare-workers",
      "cloudflare-wfp",
      "compose",
    ]);
    expect(output()).toBe(`production/web ${SHA.slice(0, 12)} up (static=v1)\n`);
    // The real lock is the host's, in the temp folder, shared with `stackra promote`.
    expect(fileDeployLock).toHaveBeenCalledWith(join(tmpdir(), "stackra-runway-locks"));
  });

  it("wires no encore-cloud provider when no engine-cloud app id is configured", async () => {
    vi.stubEnv("STACKRA_RUNWAY_ENCORE_APP", "");
    expect(await run({ env: "production", sha: SHA }).code).toBe(0);
    const providers = vi.mocked(deploy).mock.calls[0]?.[3];
    expect(providers?.map((provider) => provider.destination)).toEqual([
      "eas",
      "fumadocs",
      "static-site",
      "cloudflare-workers",
      "cloudflare-wfp",
      "compose",
    ]);
  });

  it("refuses an environment whose runway declares an approval unless the job's OIDC token proves it", async () => {
    const gated = {
      ...ROOT,
      environments: {
        production: {
          ...ROOT.environments.production,
          deploy: { on: "merge-to-main", approval: "github-environment" },
        },
      },
    } as RootRunway;
    vi.mocked(readRunway).mockReturnValue(gated);
    await expect(run({ env: "production", sha: SHA }).code).rejects.toThrow(
      "production deploys only after its approval (github-environment)",
    );
    // `--approved` alone proves nothing.
    await expect(run({ env: "production", sha: SHA, approved: true }).code).rejects.toThrow(
      "no GitHub OIDC token can be requested here",
    );
    expect(deploy).not.toHaveBeenCalled();
    vi.mocked(proveRunner).mockResolvedValueOnce({
      via: "github-oidc",
      runner: "github-actions",
      repository: "figentra/stackra",
    });
    expect(await run({ env: "production", sha: SHA }).code).toBe(0);
    expect(vi.mocked(proveRunner).mock.calls.at(-1)?.[0]).toMatchObject({
      environment: "production",
    });
    expect(deploy).toHaveBeenCalledTimes(1);
  });

  it("ships a product's web and mobile through the product publish and the other kinds through deploy()", async () => {
    const product = {
      ...ROOT,
      surfaces: { console: { shell: "os/console@3", host: "console.acme" } },
      mobile: { app: {} },
    } as unknown as RootRunway;
    vi.mocked(readRunway).mockReturnValue(product);
    expect(await run({ env: "production", sha: SHA }).code).toBe(0);
    const [context] = vi.mocked(runDeployProduct).mock.calls[0] ?? [];
    expect(context?.values).toMatchObject({ product: true, env: "production" });
    expect(context?.values).not.toHaveProperty("surfaces-only");
    expect(context?.values).not.toHaveProperty("mobile-only");
    expect(vi.mocked(deploy).mock.calls[0]?.[4]).toEqual(["services", "desktop", "docs", "static"]);
  });

  it("scopes the product publish to the kind asked for, and skips deploy() when nothing else is left", async () => {
    const product = {
      ...ROOT,
      surfaces: { console: { shell: "os/console@3", host: "console.acme" } },
      mobile: { app: {} },
    } as unknown as RootRunway;
    vi.mocked(readRunway).mockReturnValue(product);
    expect(await run({ env: "production", kind: "web", sha: SHA }).code).toBe(0);
    expect(vi.mocked(runDeployProduct).mock.calls[0]?.[0].values).toMatchObject({
      "surfaces-only": true,
    });
    expect(deploy).not.toHaveBeenCalled();
    vi.mocked(runDeployProduct).mockClear();
    expect(await run({ env: "production", kind: "mobile", sha: SHA, "dry-run": true }).code).toBe(
      0,
    );
    expect(vi.mocked(runDeployProduct).mock.calls[0]?.[0].values).toMatchObject({
      "mobile-only": true,
      "dry-run": true,
    });
  });

  it("ships named Worker members through deploy() without the product publish or its facts, in a product repository", async () => {
    // Core's root runway has surfaces; its Worker deploys (registry, static, …) still need no product facts.
    vi.mocked(readRunway).mockReturnValue({
      ...ROOT,
      surfaces: { console: { shell: "os/console@3", host: "console.acme" } },
    } as unknown as RootRunway);
    expect(await run({ env: "production", kind: "web", member: "registry", sha: SHA }).code).toBe(
      0,
    );
    expect(runDeployProduct).not.toHaveBeenCalled();
    expect(probeHosts).not.toHaveBeenCalled();
    expect(vi.mocked(deploy).mock.calls[0]?.[4]).toEqual(["web"]);
  });

  it("stops before deploy() when the product publish fails", async () => {
    vi.mocked(readRunway).mockReturnValue({
      ...ROOT,
      surfaces: { console: { shell: "os/console@3", host: "console.acme" } },
    } as unknown as RootRunway);
    vi.mocked(runDeployProduct).mockResolvedValue(1);
    expect(await run({ env: "production", sha: SHA }).code).toBe(1);
    expect(deploy).not.toHaveBeenCalled();
  });

  it("probes the host map after a product publish and fails when a host does not serve", async () => {
    vi.mocked(readRunway).mockReturnValue({
      ...ROOT,
      environments: {
        production: { ...ROOT.environments.production, domains: { zone: "acme.dev" } },
      },
      surfaces: { console: { shell: "os/console@3", host: "console" } },
    } as unknown as RootRunway);
    vi.mocked(probeHosts).mockResolvedValue([{ host: "console.acme.dev", address: "", ok: false }]);
    const { code, output } = run({ env: "production", sha: SHA });
    expect(await code).toBe(1);
    expect(probeHosts).toHaveBeenCalledWith(["console.acme.dev"]);
    expect(output()).toContain("console.acme.dev no address does not serve");
  });

  it("still plans a gated environment on a dry run without --approved", async () => {
    const gated = {
      ...ROOT,
      environments: {
        production: {
          ...ROOT.environments.production,
          deploy: { on: "merge-to-main", approval: "github-environment" },
        },
      },
    } as RootRunway;
    vi.mocked(readRunway).mockReturnValue(gated);
    expect(await run({ env: "production", sha: SHA, "dry-run": true }).code).toBe(0);
    expect(deploy).not.toHaveBeenCalled();
  });

  describe("with secrets.sync: on-deploy", () => {
    beforeEach(() => {
      vi.mocked(readRunway).mockReturnValue(syncing("encore-cloud"));
    });

    it("syncs the secrets before deploy() when services ship", async () => {
      expect(await run({ env: "production", sha: SHA }).code).toBe(0);
      expect(vi.mocked(syncSecrets).mock.calls[0]?.[0]).toMatchObject({
        environment: "production",
        repository: ".",
        dryRun: false,
      });
      expect(vi.mocked(syncSecrets).mock.invocationCallOrder[0]).toBeLessThan(
        vi.mocked(deploy).mock.invocationCallOrder[0] ?? 0,
      );
    });

    it("prints the sync's names on a dry run, and skips it when no services ship", async () => {
      expect(await run({ env: "production", sha: SHA, "dry-run": true }).code).toBe(0);
      expect(vi.mocked(syncSecrets).mock.calls[0]?.[0]).toMatchObject({ dryRun: true });
      vi.mocked(syncSecrets).mockClear();
      expect(await run({ env: "production", kind: "web", sha: SHA }).code).toBe(0);
      expect(syncSecrets).not.toHaveBeenCalled();
    });

    it("still accepts the deprecated --from-env, and the sync reads the job's environment either way", async () => {
      expect(await run({ env: "production", sha: SHA, "from-env": true }).code).toBe(0);
      expect(vi.mocked(syncSecrets).mock.calls[0]?.[0]).not.toHaveProperty("fromEnv");
      vi.mocked(syncSecrets).mockClear();
      expect(await run({ env: "production", sha: SHA }).code).toBe(0);
      expect(vi.mocked(syncSecrets).mock.calls[0]?.[0]).not.toHaveProperty("fromEnv");
    });

    it("ships nothing when the sync fails", async () => {
      vi.mocked(syncSecrets).mockRejectedValue(new Error("STRIPE_SECRET_KEY is missing"));
      await expect(run({ env: "production", sha: SHA }).code).rejects.toThrow("STRIPE_SECRET_KEY");
      expect(deploy).not.toHaveBeenCalled();
    });

    it("skips the Encore sync when the services ship to compose, whose secrets are the host's file", async () => {
      vi.mocked(readRunway).mockReturnValue(syncing("compose"));
      expect(await run({ env: "production", sha: SHA }).code).toBe(0);
      expect(await run({ env: "production", sha: SHA, "dry-run": true }).code).toBe(0);
      expect(syncSecrets).not.toHaveBeenCalled();
      expect(deploy).toHaveBeenCalledTimes(1);
    });
  });

  it("syncs no secrets when the runway does not ask for it", async () => {
    expect(await run({ env: "production", sha: SHA }).code).toBe(0);
    expect(syncSecrets).not.toHaveBeenCalled();
  });

  describe("the production watch after a deploy (STA-3695)", () => {
    it("runs once after a deploy of a watched environment, and a failed watch keeps the deploy's code", async () => {
      vi.mocked(readRunway).mockReturnValue(
        watched({ config: "apps/e2e/playwright.prod.config.ts" }),
      );
      vi.mocked(runProdWatch).mockResolvedValue(1);
      expect(await run({ env: "production", kind: "web", sha: SHA }).code).toBe(0);
      expect(runProdWatch).toHaveBeenCalledTimes(1);
      expect(vi.mocked(runProdWatch).mock.calls[0]?.[1]).toBe("production");
    });

    it("does not run without a watch, with afterDeploy off, on a dry run or after a failed deploy", async () => {
      expect(await run({ env: "production", kind: "web", sha: SHA }).code).toBe(0);
      vi.mocked(readRunway).mockReturnValue(
        watched({ config: "apps/e2e/playwright.prod.config.ts", afterDeploy: false }),
      );
      expect(await run({ env: "production", kind: "web", sha: SHA }).code).toBe(0);
      vi.mocked(readRunway).mockReturnValue(
        watched({ config: "apps/e2e/playwright.prod.config.ts" }),
      );
      expect(await run({ env: "production", kind: "web", sha: SHA, "dry-run": true }).code).toBe(0);
      vi.mocked(deploy).mockRejectedValue(new Error("production/web did not verify"));
      await expect(run({ env: "production", kind: "web", sha: SHA }).code).rejects.toThrow(
        "did not verify",
      );
      expect(runProdWatch).not.toHaveBeenCalled();
    });
  });

  describe("the Figentra Data step (STA-3842)", () => {
    const short = SHA.slice(0, 12);

    it("plans the data targets before anything ships and prints them first in the summary", async () => {
      vi.mocked(deployData).mockResolvedValue({
        outcomes: [dataOutcome("unchanged", "no changes")],
      });
      const { code, output } = run({ env: "production", sha: SHA });
      expect(await code).toBe(0);
      expect(vi.mocked(deployData).mock.calls[0]?.[0]).toMatchObject({
        repository: ".",
        runway: ROOT,
        environment: "production",
        confirmed: false,
        dryRun: false,
      });
      expect(vi.mocked(deployData).mock.invocationCallOrder[0]).toBeLessThan(
        vi.mocked(deploy).mock.invocationCallOrder[0] ?? 0,
      );
      expect(output()).toBe(
        [
          `production/data/eu-main ${short} unchanged (figentra-data: no changes)`,
          `production/web ${short} up (static=v1)`,
          "",
        ].join("\n"),
      );
    });

    it("ships nothing, not even the secret sync, when the data step stops the deploy", async () => {
      vi.mocked(readRunway).mockReturnValue({
        ...ROOT,
        secrets: { sync: "on-deploy" },
      } as RootRunway);
      const stop =
        "data: 3 change(s) on production/data/eu-main wait for --confirm core-production, so the deploy writes and ships nothing";
      vi.mocked(deployData).mockResolvedValue({
        outcomes: [dataOutcome("waiting", "3 change(s) wait for --confirm core-production")],
        stop,
      });
      const { code, output } = run({ env: "production", sha: SHA });
      expect(await code).toBe(1);
      expect(syncSecrets).not.toHaveBeenCalled();
      expect(deploy).not.toHaveBeenCalled();
      expect(output()).toBe(
        [
          `production/data/eu-main ${short} waiting (figentra-data: 3 change(s) wait for --confirm core-production)`,
          stop,
          "",
        ].join("\n"),
      );
    });

    it("takes --confirm only as <project>-<environment>, checked before anything runs", async () => {
      expect(await run({ env: "production", sha: SHA, confirm: "core-production" }).code).toBe(0);
      expect(vi.mocked(deployData).mock.calls[0]?.[0]).toMatchObject({ confirmed: true });
      await expect(run({ env: "production", sha: SHA, confirm: "yes" }).code).rejects.toThrow(
        "--confirm repeats the project and environment the data changes go to: --confirm core-production",
      );
      await expect(
        run({ env: "production", sha: SHA, confirm: "core-staging", "dry-run": true }).code,
      ).rejects.toThrow(CliUsageError);
      expect(deployData).toHaveBeenCalledTimes(1);
      expect(deploy).toHaveBeenCalledTimes(1);
    });

    it("plans no data before the environment's approval is proved", async () => {
      vi.mocked(readRunway).mockReturnValue({
        ...ROOT,
        environments: {
          production: {
            ...ROOT.environments.production,
            deploy: { on: "merge-to-main", approval: "github-environment" },
          },
        },
      } as RootRunway);
      await expect(run({ env: "production", sha: SHA }).code).rejects.toThrow(
        "production deploys only after its approval (github-environment)",
      );
      expect(deployData).not.toHaveBeenCalled();
    });

    it("plans the data first on a dry run, and fails the dry run on a refused data plan", async () => {
      vi.mocked(deployData).mockImplementation(async (options) => {
        options.log("production/data/eu-main → figentra-data");
        options.log("  no changes: live matches the declaration");
        return { outcomes: [dataOutcome("unchanged", "no changes")] };
      });
      const dry = run({
        env: "production",
        kind: "web",
        member: "static",
        sha: SHA,
        "dry-run": true,
      });
      expect(await dry.code).toBe(0);
      expect(dry.output()).toMatch(
        /^production\/data\/eu-main → figentra-data\n {2}no changes: live matches the declaration\nproduction\/web → cloudflare-workers\n/,
      );
      expect(vi.mocked(deployData).mock.calls[0]?.[0]).toMatchObject({ dryRun: true });

      const stop =
        "data: the plan of production/data/eu-main is refused, so the deploy writes and ships nothing";
      vi.mocked(deployData).mockResolvedValue({
        outcomes: [dataOutcome("refused", "1 problem(s)")],
        stop,
      });
      const refused = run({ env: "production", sha: SHA, "dry-run": true });
      expect(await refused.code).toBe(1);
      expect(refused.output().endsWith(`${stop}\n`)).toBe(true);
      expect(deploy).not.toHaveBeenCalled();
    });

    it("runs no data step when neither services nor Workers ship", async () => {
      expect(await run({ env: "production", kind: "docs", sha: SHA }).code).toBe(0);
      expect(await run({ env: "production", kind: "mobile", sha: SHA, "dry-run": true }).code).toBe(
        0,
      );
      expect(deployData).not.toHaveBeenCalled();
    });
  });
  describe("the vault stage (STA-3858)", () => {
    it("runs before the data step and before anything ships", async () => {
      expect(await run({ env: "production", sha: SHA }).code).toBe(0);
      expect(vi.mocked(deployVault).mock.calls[0]?.[0]).toMatchObject({
        runway: ROOT,
        environment: "production",
        dryRun: false,
      });
      const vaultAt = vi.mocked(deployVault).mock.invocationCallOrder[0] ?? Infinity;
      expect(vaultAt).toBeLessThan(vi.mocked(deployData).mock.invocationCallOrder[0] ?? 0);
      expect(vaultAt).toBeLessThan(vi.mocked(deploy).mock.invocationCallOrder[0] ?? 0);
    });

    it("ships nothing, not even the data step or the sync, when a copy stays blocked", async () => {
      vi.mocked(readRunway).mockReturnValue({
        ...ROOT,
        secrets: { sync: "on-deploy" },
      } as RootRunway);
      const stop =
        "vault: 1 secret copy(ies) blocked (billing/staging:/runtime/IDENTITY_LOGIN_DIRECTORY_KEY), so the deploy ships nothing";
      vi.mocked(deployVault).mockResolvedValue({ project: "core", changes: [], stop });
      const { code, output } = run({ env: "production", sha: SHA });
      expect(await code).toBe(1);
      expect(deployData).not.toHaveBeenCalled();
      expect(syncSecrets).not.toHaveBeenCalled();
      expect(deploy).not.toHaveBeenCalled();
      expect(output().endsWith(`${stop}\n`)).toBe(true);
    });

    it("lists what it would create first on a dry run", async () => {
      vi.mocked(deployVault).mockImplementation(async (options) => {
        options.log("production/vault/core → vault (core/prod)");
        return { project: "core", changes: [] };
      });
      const dry = run({
        env: "production",
        kind: "web",
        member: "static",
        sha: SHA,
        "dry-run": true,
      });
      expect(await dry.code).toBe(0);
      expect(dry.output()).toMatch(/^production\/vault\/core → vault \(core\/prod\)\n/);
      expect(vi.mocked(deployVault).mock.calls[0]?.[0]).toMatchObject({ dryRun: true });
      expect(vi.mocked(deployVault).mock.invocationCallOrder[0] ?? Infinity).toBeLessThan(
        vi.mocked(deployData).mock.invocationCallOrder[0] ?? 0,
      );
    });

    it("does not run when neither services nor Workers ship", async () => {
      expect(await run({ env: "production", kind: "docs", sha: SHA }).code).toBe(0);
      expect(deployVault).not.toHaveBeenCalled();
    });
  });
});
