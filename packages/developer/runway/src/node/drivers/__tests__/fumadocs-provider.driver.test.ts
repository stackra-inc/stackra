/**
 * Stackra file contract:
 * Purpose: unit tests of `FumadocsProviderDriver`: delegates to `StaticSiteProviderDriver` with Fumadocs defaults
 *          (`apps/docs`, `stackra build`, `.stackra/site/build/client`, `404-page`, `drop-trailing-slash`).
 * Boundary: unit tests only; temporary directories and fake `CommandRunner`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0514; ADR 0284; ADR 0352; ADR 0022.
 */
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { buildConfig } from "@stackra/config";
import { HealthStatus } from "@stackra/contracts";
import { afterEach, describe, expect, it } from "vitest";

import { RunwayConfig } from "#config/runway.config";
import { DeployKind } from "#core/enums/deploy-kind.enum";
import type { DeployTarget } from "#core/types/deploy-target.type";
import { FumadocsProviderDriver } from "#node/drivers/fumadocs-provider.driver";
import { STATIC_SITE_WRANGLER_PATH } from "#core/constants/static-site-wrangler-path.constant";

const SHA = "c".repeat(40);
const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function makeDocsTarget(settings: Record<string, unknown> = {}): DeployTarget {
  return {
    id: "production/docs",
    environment: "production",
    kind: DeployKind.Docs,
    destination: "fumadocs",
    settings,
    scope: {},
  };
}

describe("FumadocsProviderDriver", () => {
  it("plans stackra build, configured checks, and static-site wrangler deploy using config.fumadocsProjectDir", () => {
    const config = buildConfig(RunwayConfig, { values: { fumadocsProjectDir: "apps/handbook" } });
    const driver = new FumadocsProviderDriver(config);
    const steps = driver.plan(
      makeDocsTarget({
        deployOn: "merge-to-main",
        checks: ["stackra lint"],
        domain: "docs.stackra.figentra.com",
      }),
      SHA,
    );
    expect(steps).toEqual([
      { command: "stackra", args: ["build"], cwd: "apps/handbook" },
      { command: "stackra", args: ["lint"], cwd: "apps/handbook" },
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
        cwd: "apps/handbook",
      },
    ]);
  });

  it("writes Fumadocs static-assets wrangler config on apply via StaticSiteProviderDriver", async () => {
    const root = mkdtempSync(join(tmpdir(), "runway-fumadocs-"));
    tempDirs.push(root);
    const driver = new FumadocsProviderDriver(buildConfig(RunwayConfig));
    driver.rootDir = root;
    driver.run = async (cmd, args) => {
      if (cmd === "git" && args[0] === "rev-parse") return `${SHA}\n`;
      return "";
    };

    const record = await driver.apply(
      makeDocsTarget({ name: "stackra-docs", domain: "docs.stackra.figentra.com" }),
      SHA,
    );
    expect(record).toEqual({ target: "production/docs", sha: SHA, reference: "stackra-docs" });

    const written = readFileSync(join(root, "apps/docs", STATIC_SITE_WRANGLER_PATH), "utf8");
    const jsonText = written
      .split("\n")
      .filter((line) => !line.trim().startsWith("//"))
      .join("\n");
    expect(JSON.parse(jsonText)).toEqual({
      name: "stackra-docs",
      compatibility_date: "2026-01-01",
      assets: {
        directory: "../../.stackra/site/build/client",
        not_found_handling: "404-page",
        html_handling: "drop-trailing-slash",
      },
      routes: [{ pattern: "docs.stackra.figentra.com", custom_domain: true }],
    });
  });

  it("verifies and reads current deployment SHA through static-site", async () => {
    const driver = new FumadocsProviderDriver(buildConfig(RunwayConfig));
    driver.run = async () => JSON.stringify([{ annotations: { "workers/message": SHA } }]);
    const target = makeDocsTarget({ name: "stackra-docs" });

    expect(await driver.current(target)).toBe(SHA);
    expect(
      await driver.verify(target, { target: target.id, sha: SHA, reference: "stackra-docs" }),
    ).toEqual({
      status: HealthStatus.Up,
    });
  });
});
