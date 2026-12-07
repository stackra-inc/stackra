/**
 * Stackra file contract:
 * Purpose: unit tests of `DEV_COMMAND`: it is the body of the registered `dev` (`DevCommand`), surface flags need
 *          `--surface`, the infra flags are the member mode's only, and a surface run stops with a usage error before
 *          gen when the surface is bad.
 * Boundary: test only; runs `runCli` against a temporary product root; no tool process starts.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0436 (decision 6); STA-2664 (item 6).
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { DevCommand } from "#node/commands/dev.command";
import { COMMANDS } from "#node/constants/commands.constant";
import { DEV_COMMAND } from "#node/dev-surface/constants/dev-command.constant";
import { captureIo } from "#node/functions/capture-io.function";
import { runCli } from "#node/functions/run-cli.function";

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-cli-dev-"));
  writeFileSync(
    join(root, "runway.yaml"),
    'surfaces:\n  console:\n    shell: os/console@3\n    packages:\n      - "@acme/console-ui"\n',
  );
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("DEV_COMMAND", () => {
  it("is the registered dev command and documents the surface mode", () => {
    expect(COMMANDS).toContain(DevCommand);
    expect(DevCommand.body).toBe(DEV_COMMAND);
    expect(DEV_COMMAND.usage).toContain("--surface <surface>");
  });

  it("takes --tunnel in every mode and refuses it without the tunnel token, before any dev run", async () => {
    expect(DEV_COMMAND.usage).toContain("--tunnel");
    expect(DEV_COMMAND.usage).toContain("CLOUDFLARE_TUNNEL_TOKEN in the environment");
    expect(DEV_COMMAND.usage).not.toMatch(/figentra/i);
    const saved = process.env["CLOUDFLARE_TUNNEL_TOKEN"];
    delete process.env["CLOUDFLARE_TUNNEL_TOKEN"];
    try {
      for (const args of [
        ["dev", "--tunnel"],
        ["dev", "--surface", "console", "--tunnel"],
      ]) {
        const { io, output } = captureIo();
        expect(await runCli(args, io, { cwd: root })).toBe(2);
        expect(output()).toContain("--tunnel needs CLOUDFLARE_TUNNEL_TOKEN");
      }
    } finally {
      if (saved !== undefined) process.env["CLOUDFLARE_TUNNEL_TOKEN"] = saved;
    }
  });

  it("sets STACKRA_ENVIRONMENT=dev when it is unset or empty, and keeps a value that is set", async () => {
    try {
      for (const [given, expected] of [
        [undefined, "dev"],
        ["", "dev"],
        ["test", "test"],
      ] as const) {
        vi.stubEnv("STACKRA_ENVIRONMENT", given);
        // A usage error still runs after the environment is set, and starts nothing.
        expect(await runCli(["dev", "--os", "../os"], captureIo().io, { cwd: root })).toBe(2);
        expect(process.env["STACKRA_ENVIRONMENT"]).toBe(expected);
      }
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("refuses a surface flag without --surface", async () => {
    const { io, output } = captureIo();
    expect(await runCli(["dev", "--os", "../os"], io, { cwd: root })).toBe(2);
    expect(output()).toContain("--os needs --surface");
  });

  it("documents the infra flags and refuses them outside the member mode", async () => {
    expect(DEV_COMMAND.usage).toContain("--opt-in <name>[,<name>]");
    expect(DEV_COMMAND.usage).toContain("--no-infra");
    for (const [args, message] of [
      [
        ["dev", "--surface", "console", "--opt-in", "otel-lgtm"],
        "--opt-in runs in the member mode only, not with --surface",
      ],
      [
        ["dev", "--product", "--no-infra"],
        "--no-infra runs in the member mode only, not with --product",
      ],
    ] as const) {
      const { io, output } = captureIo();
      expect(await runCli(args, io, { cwd: root })).toBe(2);
      expect(output()).toContain(message);
    }
  });

  it("refuses a bad or unknown surface, and a surface with no API, before running gen", async () => {
    for (const args of [
      ["dev", "--surface", "../x"],
      ["dev", "--surface", "till"],
      ["dev", "--surface", "console", "--shell-origin", "https://shells.example.test"],
    ]) {
      const { io } = captureIo();
      expect(await runCli(args, io, { cwd: root })).toBe(2);
    }
  });
});
