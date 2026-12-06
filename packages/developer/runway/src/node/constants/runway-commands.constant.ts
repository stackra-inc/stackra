/**
 * Stackra file contract:
 * Purpose: `RUNWAY_COMMANDS`, the `runway` binary's commands on @stackra/console (ADR 0506 decision 8): plan, deploy,
 *          promote, rollback, status, validate, drift, `secrets sync`, `env check` and `env orphans`
 *          (STA-2104), `evidence` (ADR 0533), `migrations:record` (STA-2866) and `show` (the resolved
 *          configuration, plan item A42), and the Compose target's `compose build`, `render`, `secrets`, `smoke`, `up`
 *          and `down` (loop 1 step 10, STA-3273). No passthrough command is left.
 * Boundary: a frozen list of classes; the binary (`runway.ts`) runs it.
 * Runtime: node
 * Governing contract: ADR 0506 (decision 8); ADR 0352; STA-2100; STA-3273.
 */
import type { CommandClass } from "@stackra/console";

import { RunwayComposeBuildCommand } from "#node/commands/runway-compose-build.command";
import { RunwayComposeDownCommand } from "#node/commands/runway-compose-down.command";
import { RunwayComposeRenderCommand } from "#node/commands/runway-compose-render.command";
import { RunwayComposeSecretsCommand } from "#node/commands/runway-compose-secrets.command";
import { RunwayComposeSmokeCommand } from "#node/commands/runway-compose-smoke.command";
import { RunwayComposeUpCommand } from "#node/commands/runway-compose-up.command";
import { RunwayDeployCommand } from "#node/commands/runway-deploy.command";
import { RunwayDriftCommand } from "#node/commands/runway-drift.command";
import { RunwayEnvCheckCommand } from "#node/commands/runway-env-check.command";
import { RunwayEnvOrphansCommand } from "#node/commands/runway-env-orphans.command";
import { RunwayEvidenceCommand } from "#node/commands/runway-evidence.command";
import { RunwayMigrationsRecordCommand } from "#node/commands/runway-migrations-record.command";
import { RunwayPlanCommand } from "#node/commands/runway-plan.command";
import { RunwayPromoteCommand } from "#node/commands/runway-promote.command";
import { RunwayRollbackCommand } from "#node/commands/runway-rollback.command";
import { RunwaySecretsDecryptCommand } from "#node/commands/runway-secrets-decrypt.command";
import { RunwaySecretsSyncCommand } from "#node/commands/runway-secrets-sync.command";
import { RunwayShowCommand } from "#node/commands/runway-show.command";
import { RunwayStatusCommand } from "#node/commands/runway-status.command";
import { RunwayValidateCommand } from "#node/commands/runway-validate.command";

/** Every `runway` command. */
export const RUNWAY_COMMANDS: readonly CommandClass[] = Object.freeze([
  RunwayPlanCommand,
  RunwayDeployCommand,
  RunwayPromoteCommand,
  RunwayRollbackCommand,
  RunwayStatusCommand,
  RunwayValidateCommand,
  RunwayShowCommand,
  RunwayDriftCommand,
  RunwaySecretsSyncCommand,
  RunwaySecretsDecryptCommand,
  RunwayEnvCheckCommand,
  RunwayEnvOrphansCommand,
  RunwayEvidenceCommand,
  RunwayMigrationsRecordCommand,
  RunwayComposeBuildCommand,
  RunwayComposeRenderCommand,
  RunwayComposeSecretsCommand,
  RunwayComposeSmokeCommand,
  RunwayComposeUpCommand,
  RunwayComposeDownCommand,
]);
