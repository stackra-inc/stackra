/**
 * Stackra file contract:
 * Purpose: `ProdWatchCommand`, `stackra prod-watch <run|units> --env <environment> [--dir <checkout>] [--vault-path
 *          <path>]`, the production watch the root runway declares in `observability.prodWatch` (STA-3695). `run` runs
 *          the read-only Playwright watch once (`runProdWatch`) and exits with its code; the timer and `stackra deploy`
 *          call the same run. `units` prints the systemd user timer and service that run it every `everyMinutes`
 *          (`prodWatchUnits`), with the cron line for a scheduled CI workflow instead. An environment the runway does
 *          not watch exits 2 with the fix.
 * Boundary: reads the root `runway.yaml`; `run` starts one child process, `units` writes nothing (the person installs
 *           the printed files). The tracker's key reaches the run from the vault through `infisical run`, never a flag.
 * Runtime: node
 * Governing contract: ADR 0184; ADR 0173 (secrets come from the vault); ADR 0506; STA-3695.
 */
import { join } from "node:path";

import { Argument, Command, Option, type CommandIo } from "@stackra/console";
import { prodWatchPlan, prodWatchUnits } from "@stackra/runway";
import { readRunway } from "@stackra/runway/node";
import { Str } from "@stackra/validation";

import { CliUsageError } from "#node/errors/cli-usage.error";
import { runProdWatch } from "#node/prod-watch/functions/run-prod-watch.function";

/** Runs or schedules the production watch. */
export class ProdWatchCommand extends Command({
  name: "prod-watch",
  description:
    "Run the read-only production watch the runway declares (run), or print its systemd timer and cron line (units)",
  bin: true,
  examples: [
    "stackra prod-watch run --env production",
    "stackra prod-watch units --env production --dir /home/build/tanel",
  ],
}) {
  /** What to do. */
  @Argument({ description: "run (one watch now) or units (print the timer)" })
  action!: string;

  /** The watched environment. */
  @Option({
    description: "The environment to watch (required); production by default in the runway",
  })
  @Str
  env?: string;

  /** The checkout the timer's run starts in. */
  @Option({
    description: "units: the repository checkout the timer runs in; this directory by default",
  })
  @Str
  dir?: string;

  /** The vault folder of the run's secrets. */
  @Option({
    description: "units: the vault folder the run reads its secrets from; /ops by default",
  })
  @Str
  vaultPath?: string;

  /** Runs the watch or prints its units. */
  async handle(io: CommandIo): Promise<number> {
    if (this.action !== "run" && this.action !== "units")
      throw new CliUsageError(
        "name the action: stackra prod-watch <run|units> --env <environment>",
      );
    if (this.env === undefined)
      throw new CliUsageError("name the environment: --env <environment>");
    const root = readRunway(join(io.cwd, "runway.yaml"), "root");
    const plan = prodWatchPlan(root, this.env);
    if (plan === undefined)
      throw new CliUsageError(
        `runway.yaml does not watch ${this.env}: declare observability.prodWatch with config (and environments)`,
      );
    if (this.action === "run")
      return (
        (await runProdWatch(root, this.env, {
          cwd: io.cwd,
          log: (line) => io.output.line(line),
        })) ?? 0
      );
    const units = prodWatchUnits(plan, {
      project: root.project,
      workingDirectory: this.dir ?? io.cwd,
      ...(this.vaultPath === undefined ? {} : { vaultPath: this.vaultPath }),
    });
    for (const line of [
      `# ~/.config/systemd/user/${units.name}.service`,
      ...units.service.trimEnd().split("\n"),
      "",
      `# ~/.config/systemd/user/${units.name}.timer`,
      ...units.timer.trimEnd().split("\n"),
      "",
      `# then: systemctl --user daemon-reload && systemctl --user enable --now ${units.name}.timer`,
      `# without systemd, a scheduled CI workflow: on.schedule.cron "${plan.cron}"`,
    ])
      io.output.line(line);
    return 0;
  }
}
