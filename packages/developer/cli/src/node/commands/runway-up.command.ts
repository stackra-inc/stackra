/**
 * Stackra file contract:
 * Purpose: `RunwayUpWithDeployCommand`, `stackra runway up <env> --product <key> …` (STA-3856): @stackra/runway's
 *          `RunwayUpCommand` with its `deploy` stage filled in by `stackra deploy` (`deployUpStage` over the deploy
 *          command's body), since the deploy builds through gen, which Runway never imports. Every flag, stage, resume
 *          rule and exit code is `RunwayUpCommand`'s; `stackra runway`'s console registers this class in place of it.
 * Boundary: adds the deploy stage only; the deploy writes through the run's streams.
 * Runtime: node
 * Governing contract: STA-3856; ADR 0529 (decision 4: Runway's commands under `stackra runway`); ADR 0542.
 */
import type { CommandIo } from "@stackra/console";
import { RunwayUpCommand, type RunwayUpStage, type RunwayUpStageName } from "@stackra/runway/node";

import { DEPLOY_COMMAND } from "#node/product/constants/deploy-command.constant";
import { runBody } from "#node/functions/run-body.function";
import { deployUpStage } from "#node/runway-deploy/functions/deploy-up-stage.function";
import type { DeployRunner } from "#node/runway-deploy/types/deploy-runner.type";

/** `runway up` with the deploy stage. */
export class RunwayUpWithDeployCommand extends RunwayUpCommand {
  /** Runs `stackra deploy` with the run's streams; a test replaces it. */
  deployRunner: ((io: CommandIo) => DeployRunner) | undefined = undefined;

  /** The deploy stage over `stackra deploy`'s body. */
  override overrides(io: CommandIo): Partial<Record<RunwayUpStageName, RunwayUpStage>> {
    const run: DeployRunner =
      this.deployRunner?.(io) ?? ((values) => runBody(io, DEPLOY_COMMAND, { values }));
    return { deploy: deployUpStage(run) };
  }
}
