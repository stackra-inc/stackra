/**
 * Stackra file contract:
 * Purpose: `RUNWAY_COMMANDS`, the `runway` binary's commands on @stackra/console (ADR 0506 decision 8): plan, deploy,
 *          promote, rollback, status, validate, drift, `eas preflight` (STA-3701), `cutover checklist` (STA-3688),
 *          `secrets sync`, `secrets store-check` (STA-3698), `secrets ensure` and `vault ensure` (STA-3858),
 *          `env check` and `env orphans`
 *          (STA-2104), `evidence` (ADR 0533), `migrations:record` (STA-2866), `principals` (STA-3586), `identity` (the IdP bootstrap, STA-3856), `show` (the resolved
 *          configuration, plan item A42), the image step `image:publish` / `image:verify` (STA-609, ADR 0174),
 *          `data` (Figentra Data's lifecycle, ADR 0544), `resources` (the Cloudflare queues, R2 buckets and KV
 *          namespaces the Worker members declare, STA-3856), the Compose target's `compose build`, `render`,
 *          `secrets`, `smoke`, `up` and `down` (loop 1 step 10, STA-3273), `compose deploy`, which deploys the
 *          Compose stacks of `targets.compose.stacks` to their SSH hosts (STA-3856 gap G1), and `dns` (the DNS
 *          records and tunnel ingress rules of the declared hostnames, STA-3856). No passthrough command is left.
 * Boundary: a frozen list of classes; the binary (`runway.ts`) runs it.
 * Runtime: node
 * Governing contract: ADR 0506 (decision 8); ADR 0352; STA-2100; ADR 0174 (STA-609); STA-3586; ADR 0544 (STA-3616);
 *                     STA-3273; STA-3856.
 */
import type { CommandClass } from "@stackra/console";

import { RunwayComposeBuildCommand } from "#node/commands/runway-compose-build.command";
import { RunwayComposeDeployCommand } from "#node/commands/runway-compose-deploy.command";
import { RunwayComposeDownCommand } from "#node/commands/runway-compose-down.command";
import { RunwayComposeRenderCommand } from "#node/commands/runway-compose-render.command";
import { RunwayComposeSecretsCommand } from "#node/commands/runway-compose-secrets.command";
import { RunwayComposeSmokeCommand } from "#node/commands/runway-compose-smoke.command";
import { RunwayComposeUpCommand } from "#node/commands/runway-compose-up.command";
import { RunwayEasPreflightCommand } from "#node/commands/runway-eas-preflight.command";
import { RunwayDataCommand } from "#node/commands/runway-data.command";
import { RunwayCutoverChecklistCommand } from "#node/commands/runway-cutover-checklist.command";
import { RunwayDeployCommand } from "#node/commands/runway-deploy.command";
import { RunwayDnsCommand } from "#node/commands/runway-dns.command";
import { RunwayDriftCommand } from "#node/commands/runway-drift.command";
import { RunwayEnvCheckCommand } from "#node/commands/runway-env-check.command";
import { RunwayEnvOrphansCommand } from "#node/commands/runway-env-orphans.command";
import { RunwayEvidenceCommand } from "#node/commands/runway-evidence.command";
import { RunwayIdentityCommand } from "#node/commands/runway-identity.command";
import { RunwayImagePublishCommand } from "#node/commands/runway-image-publish.command";
import { RunwayImageVerifyCommand } from "#node/commands/runway-image-verify.command";
import { RunwayMigrationsRecordCommand } from "#node/commands/runway-migrations-record.command";
import { RunwayPlanCommand } from "#node/commands/runway-plan.command";
import { RunwayPrincipalsCommand } from "#node/commands/runway-principals.command";
import { RunwayPromoteCommand } from "#node/commands/runway-promote.command";
import { RunwayResourcesCommand } from "#node/commands/runway-resources.command";
import { RunwayRollbackCommand } from "#node/commands/runway-rollback.command";
import { RunwaySecretsDecryptCommand } from "#node/commands/runway-secrets-decrypt.command";
import { RunwaySecretsStoreCheckCommand } from "#node/commands/runway-secrets-store-check.command";
import { RunwaySecretsEnsureCommand } from "#node/commands/runway-secrets-ensure.command";
import { RunwaySecretsSyncCommand } from "#node/commands/runway-secrets-sync.command";
import { RunwayShowCommand } from "#node/commands/runway-show.command";
import { RunwayStatusCommand } from "#node/commands/runway-status.command";
import { RunwayValidateCommand } from "#node/commands/runway-validate.command";
import { RunwayVaultEnsureCommand } from "#node/commands/runway-vault-ensure.command";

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
  RunwayEasPreflightCommand,
  RunwayCutoverChecklistCommand,
  RunwaySecretsSyncCommand,
  RunwaySecretsStoreCheckCommand,
  RunwaySecretsDecryptCommand,
  RunwaySecretsEnsureCommand,
  RunwayVaultEnsureCommand,
  RunwayEnvCheckCommand,
  RunwayEnvOrphansCommand,
  RunwayEvidenceCommand,
  RunwayMigrationsRecordCommand,
  RunwayPrincipalsCommand,
  RunwayIdentityCommand,
  RunwayImagePublishCommand,
  RunwayImageVerifyCommand,
  RunwayDataCommand,
  RunwayResourcesCommand,
  RunwayComposeBuildCommand,
  RunwayComposeRenderCommand,
  RunwayComposeSecretsCommand,
  RunwayComposeSmokeCommand,
  RunwayComposeUpCommand,
  RunwayComposeDownCommand,
  RunwayComposeDeployCommand,
  RunwayDnsCommand,
]);
