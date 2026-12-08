/**
 * Stackra file contract:
 * Purpose: unit tests of `RunwayComposeExportCommand` (STA-3273, plan A16): `stackra runway compose export` hands
 *          the exporter the repository root and the `services/` members, prints the folder and the members (and
 *          returns them as `--json` data), refuses an environment that does not ship to compose (exit 1, nothing
 *          exported), and exits 1 naming each refusal of the exporter; `stackra runway help` lists it beside
 *          Runway's own Compose commands; and the real command uses gen's exporter.
 * Boundary: test only; temporary repositories; the exporter is a fake that writes nothing, except where the test
 *           checks which exporter the command holds.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0352 (gen is Runway's build step); ADR 0529 (decision 4);
 *                     STA-3273.
 */
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { runCommandForTest } from "@stackra/console/testing";
import { experimentalExportBuildFolder } from "@stackra/gen/node";
import type { ComposeExporter } from "@stackra/runway/node";
import { describe, expect, it } from "@stackra/testing";

import { RunwayComposeExportCommand } from "#node/commands/runway-compose-export.command";
import { captureIo } from "#node/functions/capture-io.function";
import { runCli } from "#node/functions/run-cli.function";

/** The calls the fake exporter saw, and what it answers next. */
const exported: (readonly [string, readonly string[]])[] = [];
let refusals: { code: string; message: string }[] = [];

/** The command on a fake exporter that records its calls. */
class Export extends RunwayComposeExportCommand {
  override exporter: ComposeExporter = (root, members) => {
    exported.push([root, members]);
    return { folder: ".stackra/build/app", errors: refusals };
  };
}

/** A repository on the compose preset with two service members. */
function repository(): string {
  const root = mkdtempSync(join(tmpdir(), "cli-compose-export-"));
  const files: Record<string, string> = {
    "pnpm-workspace.yaml": "packages:\n  - services/*\n",
    "runway.yaml": "version: 3\nproject: acme\nhosting: compose\nenvironments: {}\n",
    "services/catalogue/package.json": '{"name":"@acme/catalogue"}\n',
    "services/channels/package.json": '{"name":"@acme/channels"}\n',
  };
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

/** Runs `argv` with the fake-exporter command in `cwd`. */
const run = (argv: readonly string[], cwd: string) =>
  runCommandForTest([Export], argv, { cwd, requireCommand: true });

describe("stackra runway compose export", () => {
  it("exports the services members, printing them, and returns them as --json data", async () => {
    exported.length = 0;
    refusals = [];
    const root = repository();
    const printed = await run(["compose", "export"], root);
    expect(printed.exitCode).toBe(0);
    expect(printed.stdout).toContain(
      "exported .stackra/build/app from services/catalogue, services/channels",
    );
    expect(exported).toEqual([[root, ["services/catalogue", "services/channels"]]]);
    const json = await run(["compose:export", "--env", "staging", "--json"], root);
    expect((json.json as { data: unknown }).data).toEqual({
      folder: ".stackra/build/app",
      members: ["services/catalogue", "services/channels"],
    });
  });

  it("refuses an environment that does not ship to compose, and names each refusal of the exporter", async () => {
    exported.length = 0;
    refusals = [];
    const root = repository();
    expect((await run(["compose", "export", "--env", "qa"], root)).exitCode).toBe(1);
    expect(exported).toEqual([]);
    refusals = [{ code: "build_git_dependency", message: "left-pad is a git dependency" }];
    const refused = await run(["compose", "export"], root);
    expect(refused.exitCode).toBe(1);
    expect(refused.stderr.replaceAll(/[\s│╭╮╰╯─]+/g, " ")).toContain(
      "build_git_dependency: left-pad is a git dependency",
    );
  });

  it("is listed under stackra runway help, and the real command uses gen's exporter", async () => {
    const { io, output } = captureIo();
    expect(await runCli(["runway", "help"], io)).toBe(0);
    expect(output()).toMatch(/compose/);
    expect(output()).toMatch(/export/);
    expect(new RunwayComposeExportCommand().exporter).toBe(experimentalExportBuildFolder);
  });
});
