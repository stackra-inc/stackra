/**
 * Stackra file contract:
 * Purpose: `RunwayComposeExportCommand`, `stackra runway compose export [--env <env>] [--json]` (`compose:export`;
 *          STA-3273, plan A16): the Compose target's first step as a CLI step. It writes the clean build folder
 *          `.stackra/build/app/` of the `services/` members through gen's exporter (`composeExport` over
 *          `experimentalExportBuildFolder`), which `compose build` then builds the image from, and prints the folder
 *          and the members (the `--json` data).
 * Boundary: replaces only `.stackra/build/app/`, and writes nothing when the export refuses (exit 1, each refusal
 *           named). It lives in the CLI, not in @stackra/runway, because Runway never imports gen (ADR 0352: gen is
 *           Runway's build step); `RunwayCommand` adds it beside Runway's own Compose commands, so the spelling is
 *           `stackra runway compose export`. The `runway` alias binary does not have it.
 * Runtime: node
 * Governing contract: ADR 0352; ADR 0091 (amendments of 2026-12-05); ADR 0506 (decision 8: Runway commands on the
 *                     console); ADR 0529 (decision 4); the 2026-12-04 loop 1 plan, step 10; STA-3273.
 */
import { Command, Option, type CommandIo } from "@stackra/console";
import { experimentalExportBuildFolder } from "@stackra/gen/node";
import { composeExport } from "@stackra/runway/node";
import type { ComposeExporter } from "@stackra/runway/node";
import { Str } from "@stackra/validation";

/** Writes the Compose target's build folder. */
export class RunwayComposeExportCommand extends Command({
  name: "compose:export",
  bin: true,
  description:
    "Export the clean build folder (.stackra/build/app) of the services/ members, which compose build builds from",
  examples: ["stackra runway compose export", "stackra runway compose export --env staging --json"],
}) {
  /** The environment to deploy. */
  @Option({
    description: "The environment (default production); it must ship its services to compose",
  })
  @Str
  env = "production";

  /** The exporter, gen's; a test replaces it. */
  exporter: ComposeExporter = experimentalExportBuildFolder;

  /** Exports and returns the folder and its members (the `--json` data). */
  handle(io: CommandIo): { folder: string; members: readonly string[] } {
    const { folder, members } = composeExport(io.cwd, this.env, this.exporter);
    if (!io.json) io.output.line(`exported ${folder} from ${members.join(", ")}`);
    return { folder, members };
  }
}
