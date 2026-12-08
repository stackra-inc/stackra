/**
 * Stackra file contract:
 * Purpose: `runProdWatch(root, environment, options)`, one run of the production watch the root runway declares for an
 *          environment (STA-3695): the plan's Playwright command (`prodWatchPlan`) from the repository root, with
 *          `PROD_WATCH_ENV` and `PROD_WATCH_STARTED` (now, so the config's `fileFindings` files only this run's faults)
 *          added to the environment, each line printed as it comes. `stackra prod-watch run` calls it, and so does
 *          `stackra deploy` after it ships a watched environment.
 * Boundary: runs one child process through the given runner and prints through `log`; resolves with `undefined` when
 *           the environment is not watched (nothing runs), else with the run's exit code (1 when it failed to start or
 *           a spec failed). Never throws for a failed run: the watch reports, its caller decides.
 * Runtime: node
 * Governing contract: ADR 0184; STA-3695.
 */
import { prodWatchPlan, type RootRunway } from "@stackra/runway";
import { runProgram, type CommandRunner } from "@stackra/runway/node";

/**
 * Runs the production watch of `environment` once.
 *
 * @param root - the parsed root runway.
 * @param environment - the environment to watch.
 * @param options - the repository root, where lines go, a clock and, for a test, a runner.
 * @returns the run's exit code, or `undefined` when the runway does not watch `environment`.
 * @example
 * const code = await runProdWatch(root, "production", { cwd, log: (line) => io.out(`${line}\n`) });
 */
export async function runProdWatch(
  root: RootRunway,
  environment: string,
  options: {
    readonly cwd: string;
    readonly log: (line: string) => void;
    readonly now?: () => Date;
    readonly run?: CommandRunner;
  },
): Promise<number | undefined> {
  const plan = prodWatchPlan(root, environment);
  if (plan === undefined) return undefined;
  const [command, ...args] = plan.command;
  const started = (options.now ?? (() => new Date()))().toISOString();
  options.log(`production watch of ${environment}: ${plan.command.join(" ")}`);
  try {
    await (options.run ?? runProgram)(command, args, {
      cwd: options.cwd,
      env: { ...plan.env, PROD_WATCH_STARTED: started },
      onLine: options.log,
    });
    options.log(`production watch of ${environment}: no faults`);
    return 0;
  } catch (error) {
    options.log(
      `production watch of ${environment} failed: ${error instanceof Error ? error.message.split("\n")[0] : String(error)}`,
    );
    return 1;
  }
}
