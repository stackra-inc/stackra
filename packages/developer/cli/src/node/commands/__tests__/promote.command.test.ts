/**
 * Stackra file contract:
 * Purpose: unit tests of `PromoteCommand` on the console: it refuses a missing or unknown environment (exit 2),
 *          refuses a `--to` that does not deploy on promotion even on a dry run (exit 1), lists the targets on a dry
 *          run as the `--json` data (noting one without a provider; a `compose` environment has one, STA-3273), refuses
 *          an approval-gated environment without `--approved` (exit 2), and hands Runway's `promote()` both
 *          environments, the providers (the compose provider last) and the commit, then draws each record; an
 *          environment whose deploy lock is held is refused (exit 1) without promoting.
 * Boundary: test only; Runway's `readRunway`, `promote` and `fileDeployLock` are mocked, nothing is deployed. The lock is
 *           a stand-in, never the host's lock folder: `stackra deploy`'s tests and other runs of this file on the same
 *           box (every lane shares /tmp) take the same `runway:deploy:core:production` file, and whichever came second
 *           exited 1.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0352; ADR 0468; STA-607; STA-1966; STA-3273.
 */
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runCommandForTest } from "@stackra/console/testing";
import { promote } from "@stackra/runway";
import type { DeployLock, RootRunway } from "@stackra/runway";
import { fileDeployLock, proveRunner, readRunway } from "@stackra/runway/node";
import { beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { PromoteCommand } from "#node/commands/promote.command";

vi.mock("@stackra/runway", async (original) => ({
  ...(await original<Record<string, unknown>>()),
  promote: vi.fn(),
}));

vi.mock("@stackra/runway/node", async (original) => ({
  ...(await original<Record<string, unknown>>()),
  readRunway: vi.fn(),
  proveRunner: vi.fn(),
  fileDeployLock: vi.fn(),
}));

/** The console draws an error in a box; its text, unwrapped. */
const text = (stderr: string) => stderr.replaceAll(/[\s│╭╮╰╯─]+/g, " ");

const SHA = "d".repeat(40);

const ROOT = {
  project: "core",
  providers: {},
  environments: {
    staging: { destinations: { docs: "fumadocs" } },
    production: {
      destinations: { services: "encore-cloud", docs: "fumadocs" },
      deploy: { on: "promote", approval: "github-environment" },
    },
  },
  targets: { fumadocs: { outputDir: ".stackra/site/build/client" } },
} as unknown as RootRunway;

/** A deploy lock nobody holds: it runs the work. */
const FREE: DeployLock = {
  tryWith: async (_key, _ttl, work) => {
    await work();
    return true;
  },
};

/** A deploy lock another apply holds: it runs nothing. */
const HELD: DeployLock = { tryWith: async () => false };

const run = (...argv: string[]) => runCommandForTest([PromoteCommand], ["promote", ...argv]);

beforeEach(() => {
  vi.mocked(fileDeployLock).mockReset().mockReturnValue(FREE);
  vi.mocked(readRunway).mockReset().mockReturnValue(ROOT);
  vi.mocked(promote)
    .mockReset()
    .mockResolvedValue([
      {
        record: { target: "production/docs", sha: SHA, reference: "" },
        report: { status: "up" },
      },
    ] as never);
  // As on a workstation: no OIDC token proves an approval.
  vi.mocked(proveRunner)
    .mockReset()
    .mockRejectedValue(new Error("no GitHub OIDC token can be requested here"));
});

describe("PromoteCommand", () => {
  it("refuses a missing or unknown environment with exit 2", async () => {
    const missing = await run();
    expect(missing.exitCode).toBe(2);
    expect(missing.stderr).toContain("--to");
    expect((await run("--to", "production", "--from", "qa")).exitCode).toBe(2);
    expect((await run("--to", "qa")).exitCode).toBe(2);
    expect(promote).not.toHaveBeenCalled();
  });

  it("refuses a --to that does not deploy on promotion, on a dry run too", async () => {
    const dry = await run("--to", "staging", "--dry-run");
    expect(dry.exitCode).toBe(1);
    expect(text(dry.stderr)).toContain("staging is not deployed by promotion");
    expect((await run("--to", "staging", "--approved")).exitCode).toBe(1);
    expect(promote).not.toHaveBeenCalled();
  });

  it("lists the targets on a dry run as the --json data, notes one without a provider, and ships nothing", async () => {
    const result = await run("--to", "production", "--dry-run", "--json");
    expect(result.exitCode).toBe(0);
    expect((result.json as { data: unknown }).data).toEqual([
      { target: "production/services", destination: "encore-cloud", note: "no provider" },
      { target: "production/docs", destination: "fumadocs" },
    ]);
    expect(promote).not.toHaveBeenCalled();
  });

  it("finds a provider for a self-hosted compose environment (STA-3273)", async () => {
    vi.mocked(readRunway).mockReturnValue({
      ...ROOT,
      environments: {
        staging: { destinations: { services: "compose" } },
        production: { destinations: { services: "compose" }, deploy: { on: "promote" } },
      },
    } as unknown as RootRunway);
    const result = await run("--to", "production", "--dry-run", "--json");
    expect(result.exitCode).toBe(0);
    expect((result.json as { data: unknown }).data).toEqual([
      { target: "production/services", destination: "compose" },
    ]);
  });

  it("refuses an approval-gated environment unless the job's OIDC token proves it; --approved proves nothing", async () => {
    for (const result of [
      await run("--to", "production", "--sha", SHA),
      await run("--to", "production", "--sha", SHA, "--approved"),
    ]) {
      expect(result.exitCode).toBe(2);
      expect(text(result.stderr)).toContain(
        "production is promoted only after its approval (github-environment)",
      );
    }
    expect(promote).not.toHaveBeenCalled();
  });

  it("ships staging to production by default and draws each record", async () => {
    vi.mocked(proveRunner).mockResolvedValueOnce({
      via: "github-oidc",
      runner: "github-actions",
      repository: "figentra/stackra",
    });
    const result = await run("--to", "production", "--sha", SHA);
    expect(result.exitCode).toBe(0);
    expect(vi.mocked(proveRunner).mock.calls[0]?.[0]).toMatchObject({
      environment: "production",
    });
    const [root, from, to, providers, sha] = vi.mocked(promote).mock.calls[0] ?? [];
    expect([root, from, to, sha]).toEqual([ROOT, "staging", "production", SHA]);
    expect(providers?.map((provider) => provider.destination)).toEqual([
      "eas",
      "fumadocs",
      "static-site",
      "cloudflare-workers",
      // The Workers for Platforms provider (ADR 0542, amendment of 2026-12-08).
      "cloudflare-wfp",
      "compose",
    ]);
    expect(result.stdout).toContain("production/docs");
    expect(result.stdout).toContain(SHA.slice(0, 12));
    expect(result.stdout).toContain("up");
    // The real lock is the host's, in the temp folder, shared with `stackra deploy`.
    expect(fileDeployLock).toHaveBeenCalledWith(join(tmpdir(), "stackra-runway-locks"));
  });

  it("refuses an environment whose deploy lock another apply holds, and promotes nothing", async () => {
    vi.mocked(proveRunner).mockResolvedValueOnce({
      via: "github-oidc",
      runner: "github-actions",
      repository: "figentra/stackra",
    });
    vi.mocked(fileDeployLock).mockReturnValue(HELD);
    const result = await run("--to", "production", "--sha", SHA);
    expect(result.exitCode).toBe(1);
    expect(text(result.stderr)).toContain("Another apply is running in production");
    expect(promote).not.toHaveBeenCalled();
  });
});
