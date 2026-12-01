/**
 * Stackra file contract:
 * Purpose: the core repository's own monitoring, as its root runway.yaml declares it and pulumi/main.mjs applies it
 *          (STA-2955): the uptime checks of the registry (ping, signing keys, the @stackra/cli install path), the docs,
 *          static and the turbo cache at their intervals; the CI heartbeats with their periods and graces, each beaten
 *          by a scheduled workflow that reads its ping URL by name from ci/build/heartbeats and never holds a URL; and
 *          the unpublished status page on status.stackra.figentra.com. Removing any of it fails here.
 * Boundary: test only; reads runway.yaml and .github/workflows at the repository root, no network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0184, ADR 0185 (decision 1), ADR 0525. STA-1573, STA-2955.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { readRunway } from "@stackra/runway/node";
import { describe, expect, it } from "@stackra/testing";

import { observabilityPlan } from "#core/functions/observability-plan.function";

const REPO = new URL("../../../../../../", import.meta.url);
const plan = observabilityPlan(readRunway(fileURLToPath(new URL("runway.yaml", REPO)), "root"), {
  apps: {},
  services: [],
});

/** A workflow file's text. */
const workflow = (file: string) => readFileSync(new URL(`.github/workflows/${file}`, REPO), "utf8");

describe("core monitoring (root runway.yaml)", () => {
  it("probes every production path from outside", () => {
    expect(
      plan.uptime.map(
        ({ name, url, checkFrequencySeconds, expectedStatusCodes, keyword, package: pkg }) => ({
          name,
          url,
          every: checkFrequencySeconds,
          ...(expectedStatusCodes === null ? {} : { expectedStatusCodes }),
          ...(keyword === null ? {} : { keyword }),
          ...(pkg === null ? {} : { pkg }),
        }),
      ),
    ).toEqual([
      { name: "registry", url: "https://npm.stackra.figentra.com/-/ping", every: 30 },
      { name: "registry-keys", url: "https://npm.stackra.figentra.com/-/npm/v1/keys", every: 300 },
      {
        name: "registry-install-cli",
        url: "https://npm.stackra.figentra.com/",
        every: 300,
        pkg: "@stackra/cli",
      },
      { name: "docs", url: "https://docs.stackra.figentra.com/", every: 60 },
      {
        name: "docs-llms",
        url: "https://docs.stackra.figentra.com/llms.txt",
        every: 60,
        keyword: "# Stackra",
      },
      { name: "static", url: "https://static.stackra.figentra.com/", every: 60 },
      {
        name: "static-schemas",
        url: "https://static.stackra.figentra.com/schemas/index.json",
        every: 60,
        keyword: '"schemas"',
      },
      {
        name: "static-version",
        url: "https://static.stackra.figentra.com/-/version",
        every: 300,
        keyword: '"version"',
      },
      {
        name: "turbo-cache",
        url: "https://turbo.stackra.figentra.com/v8/artifacts/status",
        every: 60,
        expectedStatusCodes: [401],
      },
    ]);
  });

  it("declares the CI heartbeats with their periods and graces", () => {
    expect(plan.workflowHeartbeats).toEqual([
      {
        name: "secrets-decrypt",
        workflow: "heartbeats.yml",
        periodSeconds: 86_400,
        graceSeconds: 7200,
        secret: "HEARTBEAT_URL_SECRETS_DECRYPT",
      },
      {
        name: "ci-nightly",
        workflow: "ci.yml",
        periodSeconds: 86_400,
        graceSeconds: 10_800,
        secret: "HEARTBEAT_URL_CI_NIGHTLY",
      },
      {
        name: "latest-installable",
        workflow: "heartbeats.yml",
        periodSeconds: 21_600,
        graceSeconds: 3600,
        secret: "HEARTBEAT_URL_LATEST_INSTALLABLE",
      },
    ]);
  });

  it("beats each CI heartbeat from a scheduled workflow that reads its ping URL by name", () => {
    for (const { workflow: file, secret } of plan.workflowHeartbeats) {
      const text = workflow(file);
      expect(text, file).toMatch(/^ {2}schedule:\n(?: {4}#.*\n)* {4}- cron: "[^"]+"/m);
      expect(text, file).toContain(`scope: ci/build/heartbeats\n          names: ${secret}\n`);
      expect(text, file).toContain(`NAME: ${secret}\n`);
      // Nothing beats until the owner's Better Stack step (STA-1574) sets the variable.
      expect(text, file).toContain("vars.HEARTBEATS_ENABLED == 'true'");
      // A ping URL is a credential: never written into a workflow.
      expect(text, file).not.toMatch(/betterstack\.com\/api\/v1\/heartbeat|uptime\.betterstack/);
    }
  });

  it("decrypts ci/build/turbo daily and packs @stackra/cli and @stackra/app every 6 hours", () => {
    const text = workflow("heartbeats.yml");
    expect(text).toContain('- cron: "23 4 * * *"');
    expect(text).toContain("github.event.schedule == '23 4 * * *'");
    expect(text).toContain("scope: ci/build/turbo\n");
    expect(text).toContain('- cron: "41 */6 * * *"');
    expect(text).toContain("github.event.schedule == '41 */6 * * *'");
    expect(text).toContain("for name in @stackra/cli @stackra/app; do");
  });

  it("keeps the status page on status.stackra.figentra.com, unpublished until the owner publishes it", () => {
    expect(plan.statusPage).toMatchObject({
      subdomain: "stackra",
      customDomain: "status.stackra.figentra.com",
      published: false,
      environments: ["production"],
    });
  });
});
