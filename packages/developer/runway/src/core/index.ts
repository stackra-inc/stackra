/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `.` entry of @stackra/runway until `stackra gen` writes the entry barrels (STA-339):
 *          the runway readers the generated configs import (`baseUrlOf`, `devPorts`, `updateFeed`, folded in from the
 *          old `./ports` entry, owner Q4; `productOf`, ADR 0335), the version 3 runway check, the JSON Schema derivation, the placement
 *          check, the duplicate dev port check (`checkPorts`, STA-863), the dev compose plan (`devComposeOf`, `DEV_INFRA_KINDS`, STA-2664), the requirement driver check (`checkRequires`, STA-2049), the durable action store check (`checkActionStores`, STA-2798), the runtime-only config check (`checkRuntimeOnlyConfig`, `runtimeOnlyFields`, STA-2844), the surface host collision check (`checkHosts`, STA-1796), the region check and readers (ADR 0354; `resolveRegion` and `REGION_PRESETS`, STA-2896), the one-owner-per-zone check (`checkZoneOwners`, ADR 0519), the deploy targets, the `RunwayProvider` port and the
 *          `deploy`, `promote` and `rollback` orchestration (ADR 0352 decision 3, ADR 0400), the per-environment
 *          deploy lock (`withDeployLock`, ADR 0435), the preview database plan (`previewDatabaseOf`, `previewSeedStep`,
 *          the `PreviewDatabaseBrancher` port, ADR 0238 decision 1), the mobile onboarding ports and the store id derivation
 *          (`mobileIdsOf`, ADR 0482), the resource kinds and sizes (ADR 0493), the approved Postgres extensions (`PostgresExtension`,
 *          `APPROVED_POSTGRES_EXTENSIONS`, ADR 0160) with the extensions a server must hold and the script that creates them
 *          (`plannedExtensions`, `createExtensionsScript`, ADR 0160 note of 2026-11-26), the `SmokeDriver` port of the smoke
 *          step (STA-265), the Worker version proof (`WORKER_VERSION`, `WorkerVersionProof`, `servedVersionProblem`,
 *          STA-2786), the generated Workers service target (ADR 0542: `WORKER_BUILD_FACTS_SCHEMA`,
 *          `WORKER_SERVICE_SETTINGS_SCHEMA`, `renderWorkerBindings`, `renderWorkerServiceConfig`,
 *          `renderWorkerBuildConfig`, `workerServiceSteps`, `WORKERS_SERVICE_CONFIG`, `workerNameOf`, `queueNamePrefixOf`, `durableObjectMigrationsOf`), the
 *          one-Worker app bundle and its Workers for Platforms destination (ADR 0542 amendment of 2026-12-08, STA-3622:
 *          `mergeWorkerBuildFacts`, `WORKER_BUNDLE_FACTS_SCHEMA`, `WORKER_BUNDLE_FILES`, `renderWorkerBundleEntry`,
 *          `CLOUDFLARE_WFP_SETTINGS_SCHEMA`, `renderWfpMetadata`, `wfpScriptIdsOf`, `wfpOwnerIssuesOf`, `wfpSecretNamesOf`,
 *          `WFP_TAGS` and the
 *          `WorkersForPlatforms` port), the non-interactive EAS sequence check (`easPreflight`, `EAS_SEQUENCE`,
 *          `EasSequenceStep`, `appleTeamEnvOf`, `APPLE_TEAM_TYPES`, STA-3701), Runway's layers (`resolveRootRunway`, `resolveMemberRunway`, `renderResolvedRunway`,
 *          `HostingPreset`, `RunwayValueSource`, plan item A42: the effective configuration `stackra runway show
 *          --resolved` prints and a self-hosted driver reads), the root defaults table and its comparison
 *          (`RUNWAY_DEFAULTS`, `RunwayKeyLevel`, `compareWithDefaults`, the owner's direction of 2026-12-04), the
 *          refusal of the engine block removed in 0.34.0 (`ENGINE_BLOCK_REMOVED`, code `runway_engine_block_removed`,
 *          for the CLI's checks to share), the
 *          destinations named before their driver ships (`PLANNED_DESTINATIONS`, `plannedDestinations`), the service
 *          principals of `runway principals` (STA-3586: the `ServiceAccounts` port, `SERVICE_PRINCIPAL_SETTINGS`,
 *          `serviceAccountNameOf`, `servicePrincipalPlan`, `servicePrincipalRowsOf`), the production watch (STA-3695:
 *          `prodWatchPlan`, `prodWatchUnits`, `PROD_WATCH_DEFAULTS`), their enums, errors and types.
 * Boundary: names each re-export and declares nothing. The zod schemas, the facts reader and the dev facts path stay
 *           internal; Vite-facing helpers are `./node`'s.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision; ADR 0127 2026-10-24 note.
 */
export { RunwayConfig } from "#config/runway.config";
export { APPROVED_POSTGRES_EXTENSIONS } from "#core/constants/approved-postgres-extensions.constant";
export { REGION_PRESETS } from "#core/constants/region-presets.constant";
export { RunwayConfig$ } from "#core/constants/runway-config-schema.constant";
export { DEV_INFRA_KINDS } from "#core/constants/dev-infra-kinds.constant";
export { ENGINE_BLOCK_REMOVED } from "#core/constants/engine-block-removed.constant";
export { holdsEngineBlock } from "#core/functions/holds-engine-block.function";
export { PLANNED_DESTINATIONS } from "#core/constants/planned-destinations.constant";
export { STACKRA_LINE_OWNER } from "#core/constants/stackra-line-owner.constant";
export { PROD_WATCH_DEFAULTS } from "#core/constants/prod-watch-defaults.constant";
export { RUNWAY_DEFAULTS } from "#core/constants/runway-defaults.constant";
export { TIER_SIZES } from "#core/constants/tier-sizes.constant";
export { SERVICE_PRINCIPAL_SETTINGS } from "#core/constants/service-principal-settings.constant";
export { serviceAccountNameOf } from "#core/functions/service-account-name-of.function";
export { servicePrincipalPlan } from "#core/functions/service-principal-plan.function";
export { servicePrincipalRowsOf } from "#core/functions/service-principal-rows-of.function";
export type { ServiceAccountKey } from "#core/types/service-account-key.type";
export type { PlannedServicePrincipal } from "#core/types/planned-service-principal.type";
export type { ServicePrincipalPlan } from "#core/types/service-principal-plan.type";
export type { ServicePrincipalRow } from "#core/types/service-principal-row.type";
export { WORKER_VERSION } from "#core/constants/worker-version.constant";
export { WORKERS_SERVICE_CONFIG } from "#core/constants/workers-service-config.constant";
export { WORKER_BUILD_FACTS_SCHEMA } from "#core/constants/worker-build-facts-schema.constant";
export { WORKER_SERVICE_SETTINGS_SCHEMA } from "#core/constants/worker-service-settings-schema.constant";
export { WORKER_SERVICE_FILES } from "#core/constants/worker-service-files.constant";
export { WORKER_SERVICE_PROBES } from "#core/constants/worker-service-probes.constant";
export { CLOUDFLARE_WFP_SETTINGS_SCHEMA } from "#core/constants/cloudflare-wfp-settings-schema.constant";
export { WFP_TAGS } from "#core/constants/wfp-tags.constant";
export { WORKER_BUNDLE_FACTS_SCHEMA } from "#core/constants/worker-bundle-facts-schema.constant";
export { WORKER_BUNDLE_FILES } from "#core/constants/worker-bundle-files.constant";
export { mergeWorkerBuildFacts } from "#core/functions/merge-worker-build-facts.function";
export { renderWfpMetadata } from "#core/functions/render-wfp-metadata.function";
export { renderWorkerBundleEntry } from "#core/functions/render-worker-bundle-entry.function";
export { wfpOwnerIssuesOf } from "#core/functions/wfp-owner-issues-of.function";
export { wfpScriptIdsOf } from "#core/functions/wfp-script-ids-of.function";
export { wfpSecretNamesOf } from "#core/functions/wfp-secret-names-of.function";
export { WorkersForPlatforms } from "#core/ports/workers-for-platforms.port";
export type { CloudflareWfpSettings } from "#core/types/cloudflare-wfp-settings.type";
export type { RenderWfpMetadataOptions } from "#core/types/render-wfp-metadata-options.type";
export type { RenderWorkerBundleEntryOptions } from "#core/types/render-worker-bundle-entry-options.type";
export type { WfpBinding } from "#core/types/wfp-binding.type";
export type { WfpBundleSummary } from "#core/types/wfp-bundle-summary.type";
export type { WfpModule } from "#core/types/wfp-module.type";
export type { WfpScript } from "#core/types/wfp-script.type";
export type { WfpScriptIds } from "#core/types/wfp-script-ids.type";
export type { WfpScriptMetadata } from "#core/types/wfp-script-metadata.type";
export type { WfpScriptUpload } from "#core/types/wfp-script-upload.type";
export type { WorkerBundleFacts } from "#core/types/worker-bundle-facts.type";
export type { WorkerBundleInput } from "#core/types/worker-bundle-input.type";
export { DIRECT_DATABASE_URL_VARIABLE } from "#core/constants/direct-database-url-variable.constant";
export { durableObjectMigrationsOf } from "#core/functions/durable-object-migrations-of.function";
export { durableObjectTag } from "#core/functions/durable-object-tag.function";
export { queueNamePrefixOf } from "#core/functions/queue-name-prefix-of.function";
export { renderWorkerBindings } from "#core/functions/render-worker-bindings.function";
export { APPLE_TEAM_TYPES } from "#core/constants/apple-team-types.constant";
export { EAS_SEQUENCE } from "#core/constants/eas-sequence.constant";
export { EasSequenceStep } from "#core/enums/eas-sequence-step.enum";
export { appleTeamEnvOf } from "#core/functions/apple-team-env-of.function";
export { easPreflight } from "#core/functions/eas-preflight.function";
export type { EasPreflightFinding } from "#core/types/eas-preflight-finding.type";
export { renderWorkerBuildConfig } from "#core/functions/render-worker-build-config.function";
export { renderWorkerServiceConfig } from "#core/functions/render-worker-service-config.function";
export { workerNameOf } from "#core/functions/worker-name-of.function";
export { workerServiceSteps } from "#core/functions/worker-service-steps.function";
export type { DurableObjectMigrations } from "#core/types/durable-object-migrations.type";
export type { LiveDurableObjects } from "#core/types/live-durable-objects.type";
export type { RenderWorkerBindingsOptions } from "#core/types/render-worker-bindings-options.type";
export type { RenderWorkerBuildConfigOptions } from "#core/types/render-worker-build-config-options.type";
export type { RenderWorkerServiceConfigOptions } from "#core/types/render-worker-service-config-options.type";
export type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";
export type { WorkerExporter } from "#core/types/worker-exporter.type";
export type { WorkerServiceSettings } from "#core/types/worker-service-settings.type";
export type { WranglerBindings } from "#core/types/wrangler-bindings.type";
export { AppleCapability } from "#core/enums/apple-capability.enum";
export { CacheEviction } from "#core/enums/cache-eviction.enum";
export { CacheMode } from "#core/enums/cache-mode.enum";
export { DeployKind } from "#core/enums/deploy-kind.enum";
export { EnvironmentTier } from "#core/enums/environment-tier.enum";
export { HostingPreset } from "#core/enums/hosting-preset.enum";
export { GoogleProjectState } from "#core/enums/google-project-state.enum";
export { OnboardStepState } from "#core/enums/onboard-step-state.enum";
export { PostgresExtension } from "#core/enums/postgres-extension.enum";
export { PreviewDatabaseSource } from "#core/enums/preview-database-source.enum";
export { ResourceKind } from "#core/enums/resource-kind.enum";
export { ResourceSize } from "#core/enums/resource-size.enum";
export { RequirementEngine } from "#core/enums/requirement-engine.enum";
export { RunwayCloud } from "#core/enums/runway-cloud.enum";
export { RegionKey } from "#core/enums/region-key.enum";
export { RunwayEnvironment } from "#core/enums/runway-environment.enum";
export { RunwayKeyLevel } from "#core/enums/runway-key-level.enum";
export { RunwayKind } from "#core/enums/runway-kind.enum";
export { RunwayValueSource } from "#core/enums/runway-value-source.enum";
export { WorkerPreset } from "#core/enums/worker-preset.enum";
export { WorkerVersionProof } from "#core/enums/worker-version-proof.enum";
export { TopologyMode } from "#core/enums/topology-mode.enum";
export { RunwayDeployFailedError } from "#core/errors/runway-deploy-failed.error";
export { RunwayImageRejectedError } from "#core/errors/runway-image-rejected.error";
export { RunwayInvalidError } from "#core/errors/runway-invalid.error";
export { RunwayLockedError } from "#core/errors/runway-locked.error";
export { RunwaySmokeFailedError } from "#core/errors/runway-smoke-failed.error";
export { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
export { baseUrlOf } from "#core/functions/base-url-of.function";
export { checkActionStores } from "#core/functions/check-action-stores.function";
export { checkPlacement } from "#core/functions/check-placement.function";
export { checkDestinations } from "#core/functions/check-destinations.function";
export { checkEnvironmentRegion } from "#core/functions/check-environment-region.function";
export { deprecatedFields } from "#core/functions/deprecated-fields.function";
export { checkHosts } from "#core/functions/check-hosts.function";
export { environmentSizesOf } from "#core/functions/environment-sizes-of.function";
export { prodWatchPlan } from "#core/functions/prod-watch-plan.function";
export { prodWatchUnits } from "#core/functions/prod-watch-units.function";
export { surfaceHosts } from "#core/functions/surface-hosts.function";
export { checkPorts } from "#core/functions/check-ports.function";
export { checkRequires } from "#core/functions/check-requires.function";
export { checkRuntimeOnlyConfig } from "#core/functions/check-runtime-only-config.function";
export { checkRegions } from "#core/functions/check-regions.function";
export { checkZoneOwners } from "#core/functions/check-zone-owners.function";
export { compareWithDefaults } from "#core/functions/compare-with-defaults.function";
export { createExtensionsScript } from "#core/functions/create-extensions-script.function";
export { deploy } from "#core/functions/deploy.function";
export { deployTargets } from "#core/functions/deploy-targets.function";
export { devComposeOf } from "#core/functions/dev-compose-of.function";
export { devPorts } from "#core/functions/dev-ports.function";
export { mobileIdsOf } from "#core/functions/mobile-ids-of.function";
export { parseRunway } from "#core/functions/parse-runway.function";
export { plannedDestinations } from "#core/functions/planned-destinations.function";
export { plannedExtensions } from "#core/functions/planned-extensions.function";
export { poolMaxOf } from "#core/functions/pool-max-of.function";
export { previewDatabaseOf } from "#core/functions/preview-database-of.function";
export { previewSeedStep } from "#core/functions/preview-seed-step.function";
export { productOf } from "#core/functions/product-of.function";
export { promote } from "#core/functions/promote.function";
export { regionsOf } from "#core/functions/regions-of.function";
export { renderResolvedRunway } from "#core/functions/render-resolved-runway.function";
export { resolveMemberRunway } from "#core/functions/resolve-member-runway.function";
export { resolveRegion } from "#core/functions/resolve-region.function";
export { resolveRootRunway } from "#core/functions/resolve-root-runway.function";
export { rollback } from "#core/functions/rollback.function";
export { runtimeOnlyFields } from "#core/functions/runtime-only-fields.function";
export { diffWorkerSettings } from "#core/functions/diff-worker-settings.function";
export { servedVersionProblem } from "#core/functions/served-version-problem.function";
export { renderWranglerConfig } from "#core/functions/render-wrangler-config.function";
export { runwayJsonSchema } from "#core/functions/runway-json-schema.function";
export { unusedCloudOptIns } from "#core/functions/unused-cloud-opt-ins.function";
export { workerSettingsOf } from "#core/functions/worker-settings-of.function";
export { updateFeed } from "#core/functions/update-feed.function";
export { withDeployLock } from "#core/functions/with-deploy-lock.function";
export { AppleDeveloper } from "#core/ports/apple-developer.port";
export { ExpoProjects } from "#core/ports/expo-projects.port";
export { Firebase } from "#core/ports/firebase.port";
export { GoogleCloud } from "#core/ports/google-cloud.port";
export { PlayConsole } from "#core/ports/play-console.port";
export { PreviewDatabaseBrancher } from "#core/ports/preview-database-brancher.port";
export { RunwayProvider } from "#core/ports/runway-provider.port";
export { SentryProjects } from "#core/ports/sentry-projects.port";
export { ServiceAccounts } from "#core/ports/service-accounts.port";
export { SmokeDriver } from "#core/ports/smoke-driver.port";
export { VaultWriter } from "#core/ports/vault-writer.port";
export type { AppRunway } from "#core/types/app-runway.type";
export type { AppleBundle } from "#core/types/apple-bundle.type";
export type { DefaultsDiff } from "#core/types/defaults-diff.type";
export type { DeployLock } from "#core/types/deploy-lock.type";
export type { ImageStep } from "#core/types/image-step.type";
export type { DeployRecord } from "#core/types/deploy-record.type";
export type { DeployResult } from "#core/types/deploy-result.type";
export type { DeployStep } from "#core/types/deploy-step.type";
export type { DeployTarget } from "#core/types/deploy-target.type";
export type { DriftRow } from "#core/types/drift-row.type";
export type { EnvironmentSizes } from "#core/types/environment-sizes.type";
export type { WorkerDrift } from "#core/types/worker-drift.type";
export type { ComposeDocument } from "#core/types/compose-document.type";
export type { ComposeService } from "#core/types/compose-service.type";
export type { DevComposeInput } from "#core/types/dev-compose-input.type";
export type { DevComposePlan } from "#core/types/dev-compose-plan.type";
export type { DevCredentialFallback } from "#core/types/dev-credential-fallback.type";
export type { DevInfraHealthcheck } from "#core/types/dev-infra-healthcheck.type";
export type { DevInfraIssue } from "#core/types/dev-infra-issue.type";
export type { DevInfraKind } from "#core/types/dev-infra-kind.type";
export type { DevInfraService } from "#core/types/dev-infra-service.type";
export type { DevPorts } from "#core/types/dev-ports.type";
export type { EnvironmentCloud } from "#core/types/environment-cloud.type";
export type { ExpoCredentials } from "#core/types/expo-credentials.type";
export type { MobileIds } from "#core/types/mobile-ids.type";
export type { PlacementIssue } from "#core/types/placement-issue.type";
export type { PlayApp } from "#core/types/play-app.type";
export type { HostIssue } from "#core/types/host-issue.type";
export type { PortIssue } from "#core/types/port-issue.type";
export type { PreviewDatabase } from "#core/types/preview-database.type";
export type { Product } from "#core/types/product.type";
export type { RegionIssue } from "#core/types/region-issue.type";
export type { ResolvedEntry } from "#core/types/resolved-entry.type";
export type { ResolvedRunway } from "#core/types/resolved-runway.type";
export type { ZoneOwnerIssue } from "#core/types/zone-owner-issue.type";
export type { ProdWatchPlan } from "#core/types/prod-watch-plan.type";
export type { RootRunway } from "#core/types/root-runway.type";
export type { RunwayDefault } from "#core/types/runway-default.type";
export type { RunwayDocument } from "#core/types/runway-document.type";
export type { RunwayFacts } from "#core/types/runway-facts.type";
export type { RunwayIssue } from "#core/types/runway-issue.type";
export type { RuntimeOnlyField } from "#core/types/runtime-only-field.type";
export type { RunwayRegion } from "#core/types/runway-region.type";
export type { SmokeResult } from "#core/types/smoke-result.type";
export type { SmokeSubject } from "#core/types/smoke-subject.type";
export type { ServiceRunway } from "#core/types/service-runway.type";
