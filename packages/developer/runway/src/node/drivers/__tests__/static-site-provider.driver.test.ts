/**
 * Stackra file contract:
 * Purpose: unit tests of `StaticSiteProviderDriver`: planning, applying (writing `.stackra/static-site/wrangler.jsonc`
 *          and deploying via wrangler), Cloudflare Pages mode, multi-member static sites, `current`, `verify`, and
 *          `rollback`.
 * Boundary: unit tests only; temporary directories and fake `CommandRunner`, no real wrangler or network calls.
 * Runtime: node (vitest)
 * Governing contract: ADR 0284; ADR 0352; ADR 0022.
 */
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { HealthStatus } from "@stackra/contracts";
import { afterEach, describe, expect, it } from "vitest";

import { DeployKind } from "#core/enums/deploy-kind.enum";
import type { DeployTarget } from "#core/types/deploy-target.type";
import { STATIC_SITE_WRANGLER_PATH } from "#core/constants/static-site-wrangler-path.constant";
import { StaticSiteProviderDriver } from "#node/drivers/static-site-provider.driver";
import type { CommandRunner } from "#node/types/command-runner.type";

const SHA = "a".repeat(40);
const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function makeTarget(settings: Record<string, unknown>): DeployTarget {
  return {
    id: "production/static",
    environment: "production",
    kind: DeployKind.Static,
    destination: "static-site",
    settings,
    scope: {},
  };
}

describe("StaticSiteProviderDriver", () => {
  it("plans build, checks, and wrangler static-assets deploy for a single site", () => {
    const driver = new StaticSiteProviderDriver();
    const steps = driver.plan(
      makeTarget({
        path: "apps/marketing",
        name: "marketing",
        build: "pnpm build",
        outputDir: "dist",
        checks: ["pnpm lint"],
        notFound: "single-page-application",
      }),
      SHA,
    );
    expect(steps).toEqual([
      { command: "pnpm", args: ["build"], cwd: "apps/marketing" },
      { command: "pnpm", args: ["lint"], cwd: "apps/marketing" },
      {
        command: "pnpm",
        args: [
          "exec",
          "wrangler",
          "deploy",
          "--config",
          STATIC_SITE_WRANGLER_PATH,
          "--message",
          SHA,
        ],
        cwd: "apps/marketing",
      },
    ]);
  });

  it("supports Cloudflare Pages provider when requested", () => {
    const driver = new StaticSiteProviderDriver();
    const steps = driver.plan(
      makeTarget({
        path: "apps/landing",
        name: "landing-pages",
        build: "pnpm build",
        outputDir: "dist",
        provider: "cloudflare-pages",
      }),
      SHA,
    );
    expect(steps.at(-1)).toEqual({
      command: "pnpm",
      args: [
        "exec",
        "wrangler",
        "pages",
        "deploy",
        "dist",
        "--project-name",
        "landing-pages",
        "--commit-hash",
        SHA,
      ],
      cwd: "apps/landing",
    });
  });

  it("writes generated static-assets wrangler.jsonc on apply and runs commands", async () => {
    const root = mkdtempSync(join(tmpdir(), "runway-static-site-"));
    tempDirs.push(root);
    const ran: Array<{ command: string; args: readonly string[]; cwd?: string | undefined }> = [];
    const runner: CommandRunner = async (command, args, opts) => {
      ran.push({ command, args, cwd: opts.cwd });
      if (command === "git" && args[0] === "rev-parse") return `${SHA}\n`;
      return "";
    };
    const driver = new StaticSiteProviderDriver();
    driver.run = runner;
    driver.rootDir = root;

    const record = await driver.apply(
      makeTarget({
        path: "apps/handbook",
        name: "retail-handbook",
        build: "stackra build",
        outputDir: ".stackra/site/build/client",
        notFound: "404-page",
        htmlHandling: "drop-trailing-slash",
        domain: "docs.retail.example.com",
      }),
      SHA,
    );

    expect(record).toEqual({ target: "production/static", sha: SHA, reference: "retail-handbook" });
    const written = readFileSync(join(root, "apps/handbook", STATIC_SITE_WRANGLER_PATH), "utf8");
    const jsonText = written
      .split("\n")
      .filter((line) => !line.trim().startsWith("//"))
      .join("\n");
    expect(JSON.parse(jsonText)).toEqual({
      name: "retail-handbook",
      compatibility_date: "2026-01-01",
      assets: {
        directory: "../../.stackra/site/build/client",
        not_found_handling: "404-page",
        html_handling: "drop-trailing-slash",
      },
      routes: [{ pattern: "docs.retail.example.com", custom_domain: true }],
    });
    expect(ran.map((r) => r.command)).toEqual(["git", "stackra", "pnpm"]);
  });

  it("supports multiple named members", () => {
    const driver = new StaticSiteProviderDriver();
    const steps = driver.plan(
      makeTarget({
        compatibilityDate: "2026-12-01",
        members: {
          handbook: {
            path: "apps/handbook",
            outputDir: ".stackra/site/build/client",
            build: "stackra build",
          },
          landing: { path: "apps/landing", outputDir: "dist", build: "pnpm build" },
        },
      }),
      SHA,
    );
    expect(steps).toHaveLength(4);
    expect(steps[0]?.cwd).toBe("apps/handbook");
    expect(steps[2]?.cwd).toBe("apps/landing");
  });

  it("reads current deployment SHA, verifies health, and refuses rollback", async () => {
    const driver = new StaticSiteProviderDriver();
    driver.run = async () => JSON.stringify([{ annotations: { "workers/message": SHA } }]);
    const target = makeTarget({ name: "handbook", outputDir: "dist" });

    expect(await driver.current(target)).toBe(SHA);
    expect(
      await driver.verify(target, { target: target.id, sha: SHA, reference: "handbook" }),
    ).toEqual({
      status: HealthStatus.Up,
    });
    expect(
      await driver.verify(target, {
        target: target.id,
        sha: "b".repeat(40),
        reference: "handbook",
      }),
    ).toMatchObject({ status: HealthStatus.Down });
    await expect(
      driver.rollback(target, { target: target.id, sha: SHA, reference: "handbook" }),
    ).rejects.toThrow(/promote/);
  });
});
