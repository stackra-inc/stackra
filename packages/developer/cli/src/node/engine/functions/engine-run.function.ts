/**
 * Stackra file contract:
 * Purpose: `engineRun(args, cwd, options?)`, the one way the CLI builds an engine process (`ToolRun`): the delivered,
 *          verified binary from the per-user cache (or the `STACKRA_ENGINE_BINARY` override), never whatever
 *          engine is on `PATH`, with telemetry off (`ENGINE_ENV`) (questionnaire V6).
 * Boundary: synchronous and side-effect free apart from reading the cache record, so `resolveTool` stays pure; it
 *           never downloads. A command that starts the engine calls `deliverEngine` first, which downloads, verifies
 *           and checks the version; without that, an empty cache is refused here with the command that fills it.
 *           For `STACKRA_ENGINE_BINARY` it neither prints the override notice nor checks the version: a caller must run
 *           `deliverEngine` first, which does both (today `toolCommand` does, before every service dev run).
 * Runtime: node
 * Governing contract: STA-3270 (one engine path, telemetry off; review finding L8).
 */
import { ENGINE_ENV } from "#node/engine/constants/engine-env.constant";
import { EngineUnavailableError } from "#node/engine/errors/engine-unavailable.error";
import { engineOverride } from "#node/engine/functions/engine-override.function";
import { enginePlace } from "#node/engine/functions/engine-place.function";
import { readDeliveredEngine } from "#node/engine/functions/read-delivered-engine.function";
import type { EngineOptions } from "#node/engine/types/engine-options.type";
import type { ToolRun } from "#node/types/tool-run.type";

/**
 * The engine process for `args` in `cwd`.
 *
 * @param args - the engine's arguments (`["run"]`).
 * @param cwd - where it runs (the service's member root).
 * @param options - the machine's inputs; each defaults to the real one.
 * @throws EngineUnavailableError when the pinned engine is not delivered yet.
 * @example
 * engineRun(["run"], "/repo/services/orders");
 * // { command: "/Users/ana/.cache/stackra/engine/1.58.10/engine/bin/encore", args: ["run"], cwd, env: {…} }
 */
export function engineRun(
  args: readonly string[],
  cwd: string,
  options: EngineOptions = {},
): ToolRun {
  const override = engineOverride(options.env ?? process.env);
  if (override !== undefined) return { command: override, args, cwd, env: ENGINE_ENV };
  const place = enginePlace(options);
  const command = readDeliveredEngine(place);
  if (command === undefined)
    throw new EngineUnavailableError(
      `the engine ${place.version} is not in the cache (${place.dir}): run \`stackra engine fetch\``,
    );
  return { command, args, cwd, env: ENGINE_ENV };
}
