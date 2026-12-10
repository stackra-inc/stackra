/**
 * Stackra file contract:
 * Purpose: `runwayUpOverrides(io)`, the stages `stackra runway up` (STA-3856) puts in place of @stackra/runway's
 *          built ones: the `deploy` stage over `stackra deploy`'s own body (`deployUpStage` over `runBody` of
 *          `DEPLOY_COMMAND`), since the deploy builds through gen, which Runway never imports. `stackra runway` sets it as
 *          `RunwayUpCommand.hostOverrides` before it runs Runway's console.
 * Boundary: builds the stage only; the deploy writes through the run's streams when the stage runs.
 * Runtime: node
 * Governing contract: STA-3856; ADR 0529 (decision 4: Runway's commands under `stackra runway`); ADR 0542.
 */
import type { CommandIo } from "@stackra/console";
import type { RunwayUpStage, RunwayUpStageName } from "@stackra/runway/node";

import { runBody } from "#node/functions/run-body.function";
import { DEPLOY_COMMAND } from "#node/product/constants/deploy-command.constant";
import { deployUpStage } from "#node/runway-deploy/functions/deploy-up-stage.function";

/**
 * The CLI's stages of `runway up`.
 *
 * @example
 * RunwayUpCommand.hostOverrides = runwayUpOverrides;
 */
export function runwayUpOverrides(
  io: CommandIo,
): Partial<Record<RunwayUpStageName, RunwayUpStage>> {
  return { deploy: deployUpStage((values) => runBody(io, DEPLOY_COMMAND, { values })) };
}
