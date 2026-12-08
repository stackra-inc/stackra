/**
 * Stackra file contract:
 * Purpose: unit tests of `stackra deploy` without `--product`: it refuses a missing environment or an unknown kind,
 *          prints each target's plan on a dry run (with the Worker members `--member` names), and hands Runway's
 *          `deploy()` the commit, every provider (the `cloudflare-wfp` one last) and the kind filter, then reports each
 *          record; named Worker members
 *          skip the product publish. With `secrets.sync: on-deploy` it syncs the secrets first when services ship
 *          (from the job's environment; `--from-env` is accepted and ignored), and stops if the sync fails.
 * Boundary: test only; Runway's `readRunway`, `readRunways`, `syncSecrets`, `deploy` and `fileDeployLock` are mocked,
 *           nothing is deployed. The lock is a stand-in, never the host's lock folder: the real one is a file shared by
 *           every run on the box (and by `stackra promote`'s tests), and a second holder of it exited 1.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0352 (decisions 1 and 3); STA-1921; STA-606; ADR 0542
 *                     (amendment of 2026-12-08).
 */
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { deploy } from "@stackra/runway";
import type { DeployLock, RootRunway } from "@stackra/runway";
import {
  fileDeployLock,
  proveGithubJob,
  readRunway,
  readRunways,
  syncSecrets,
} from "@stackra/runway/node";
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
  proveGithubJob: vi.fn(),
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
  environments: { production: { destinations: { web: "cloudflare-workers", docs: "mintlify" } } },
  targets: {
    "cloudflare-workers": {
      members: { static: { path: "workers/static" }, registry: { path: "workers/registry" } },
    },
    mintlify: { branch: "docs-site" },
  },
} as unknown as RootRunway;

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
  // As on a workstation: no OIDC token proves an approval.
  vi.mocked(proveGithubJob)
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
      "mintlify",
      "cloudflare-workers",
      "cloudflare-wfp",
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
      "mintlify",
      "cloudflare-workers",
      "cloudflare-wfp",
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
    vi.mocked(proveGithubJob).mockResolvedValueOnce({ repository: "figentra/stackra" });
    expect(await run({ env: "production", sha: SHA }).code).toBe(0);
    expect(vi.mocked(proveGithubJob).mock.calls.at(-1)?.[0]).toMatchObject({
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
    expect(vi.mocked(deploy).mock.calls[0]?.[4]).toEqual(["services", "desktop", "docs"]);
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
      vi.mocked(readRunway).mockReturnValue({
        ...ROOT,
        secrets: { sync: "on-deploy" },
      } as RootRunway);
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
});
