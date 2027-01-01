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
 *          `renderWorkerBuildConfig`, `workerServiceSteps`, `WORKERS_SERVICE_CONFIG`, `WORKERS_PACKAGE_PRESETS`, `workerNameOf`, `queueNamePrefixOf`, `durableObjectMigrationsOf`; its
 *          local dev run, STA-3294 Q10: `DevServiceRuntime`, `devServiceRuntimeOf`, `WORKER_DEV_SETTINGS`,
 *          `renderWorkerDevConfig`; the product's API gateway, STA-3827: `WORKER_GATEWAY`,
 *          `WORKER_GATEWAY_SETTINGS_SCHEMA`, `GATEWAY_MOUNT_PATTERN`, `checkWorkersGateway`, `gatewayRoutesOf`,
 *          `isPrivateWorkerMember`, `gatewayBindingOf`, `gatewayPlanOf`, `gatewayWorkerNameOf`,
 *          `renderGatewayConfig`), the one-Worker app bundle and its Workers for Platforms destination (ADR 0542
 *          amendment of 2026-12-08, STA-3622: `mergeWorkerBuildFacts`, `WORKER_BUNDLE_FACTS_SCHEMA`, `WORKER_BUNDLE_FILES`,
 *          `renderWorkerBundleEntry`, `CLOUDFLARE_WFP_SETTINGS_SCHEMA`, `renderWfpMetadata`, `wfpScriptIdsOf`,
 *          `wfpOwnerIssuesOf`, `wfpSecretNamesOf`, `WFP_TAGS` and the `WorkersForPlatforms` port), the non-interactive EAS sequence check (`easPreflight`, `EAS_SEQUENCE`, `EasSequenceStep`, `appleTeamEnvOf`, `APPLE_TEAM_TYPES`, STA-3701), the after-cutover checklist of a host move (`cutoverChecklist`, `renderCutoverChecklist`, `CUTOVER_CONSOLES`, STA-3688), the transient platform failures a deploy retries (`transientReasonOf`, `TRANSIENT_PLATFORM_ERRORS`, STA-3696), the vault to Secrets Store sync preflight (`checkSecretsStoreSync`, `secretsStoreSyncLines`, `secretsStoreRequirementsOf`, `SECRETS_STORE_NAME_PATTERN`, STA-3698), the per-environment Secrets Store names (`secretsStoreNamesOf`, `checkSecretsStoreEnvironments`, `SecretsStoreBinding`, STA-3796), Runway's layers (`resolveRootRunway`, `resolveMemberRunway`, `renderResolvedRunway`,
 *          `HostingPreset`, `RunwayValueSource`, plan item A42: the effective configuration `stackra runway show
 *          --resolved` prints and a self-hosted driver reads), the root defaults table and its comparison
 *          (`RUNWAY_DEFAULTS`, `RunwayKeyLevel`, `compareWithDefaults`, the owner's direction of 2026-12-04), the
 *          refusal of the engine block removed in 0.34.0 (`ENGINE_BLOCK_REMOVED`, code `runway_engine_block_removed`,
 *          for the CLI's checks to share), the
 *          destinations named before their driver ships (`PLANNED_DESTINATIONS`, `plannedDestinations`; empty
 *          since `compose` was driven), a service
 *          member's own destination check (`checkServiceDestinations`, `plannedServiceDestinations`, ADR 0542
 *          decision 2), the service principals of `runway principals` (STA-3586: the `ServiceAccounts` port,
 *          `SERVICE_PRINCIPAL_SETTINGS`, `serviceAccountNameOf`, `servicePrincipalPlan`, `servicePrincipalRowsOf`),
 *          the identity provider's bootstrap of `runway identity` (STA-3856: the `IdentityProviderAdmin` port,
 *          `IDENTITY_BOOTSTRAP_SETTINGS`, `identityApplyPlan` and its types),
 *          the production watch (STA-3695: `prodWatchPlan`, `prodWatchUnits`, `PROD_WATCH_DEFAULTS`), Figentra Data
 *          (ADR 0544, STA-3616: the `DatabaseCluster`, `DatabaseProvisioner`, `HyperdriveConfigs` and
 *          `DatabaseBackups` ports, the cluster and database schemas and defaults, `planData`, `applyData`,
 *          `readDataLive`, rotation, the Pigsty inventory render and import, the restore plan; and, for the data step of
 *          a deploy, STA-3842: its targets, `dataTargetsOf`, and the words it needs before it writes data,
 *          `deployConfirmation`), the Cloudflare account resources of `runway resources` (STA-3856: the
 *          `CloudflareResources` port, `CloudflareResourceKind`, `cloudflareResourcePlanOf` and its types), the DNS of
 *          the hosts Runway provisions (STA-3856: the `DnsRecords` and `TunnelConfigs` ports, `tunnelHostsOf`,
 *          `planDns`, `dnsPlanLines`, the `managed-by` mark of `dnsMarkOf` and `dnsOwnerOf`, `RUNWAY_DNS`,
 *          `DnsChangeKind`), the console's mobile settings text
 *          on how a member's app reaches the stores (`WHITE_LABEL_PUBLISHING_WORDS`, ADR 0545 decision 7, STA-3734),
 *          the Compose target's pure planners (`composeDeployOf`, `composeMembersOf`, `databaseRolesSqlOf`,
 *          `runtimeConfigOf`, `secretsFileOf`, `composeSecretNamesOf`, `builderDockerfileOf`, `imageDockerfileOf`,
 *          `COMPOSE_DEPLOY`, `COMPOSE_IMAGES`, `ENGINE_RELEASES`, `BUILD_FACTS_SCHEMA`, loop 1 step 10, STA-3273), the
 *          Compose stacks on an SSH host (STA-3856 gap G1: the `ComposeHost`, `VaultReader` and `TunnelIngress` ports,
 *          `COMPOSE_STACK_DEFAULTS`, `composeStackSettingsOf`, `composeStackRenderOf`, `composeStacksOf`), their enums,
 *          errors and types. The vault stage (STA-3858): the `VaultProvisioner` and
 *          `SecretsStore` ports, the generator registry (`SECRET_GENERATORS`, `SecretFormat`, `generateSecret`,
 *          `defaultGeneratorContext`), the layout (`vaultLayoutOf`, `VAULT_DEFAULTS`), the two steps (`provisionVault`,
 *          `ensureGeneratedSecrets`), the line printer (`vaultChangeLine`) and their types.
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
export { BUILD_FACTS_SCHEMA } from "#core/constants/build-facts-schema.constant";
export { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";
export { COMPOSE_IMAGES } from "#core/constants/compose-images.constant";
export { COMPOSE_STACK_DEFAULTS } from "#core/constants/compose-stack-defaults.constant";
export { ENGINE_RELEASES } from "#core/constants/engine-releases.constant";
export { ENGINE_BLOCK_REMOVED } from "#core/constants/engine-block-removed.constant";
export { WHITE_LABEL_PUBLISHING_WORDS } from "#core/constants/white-label-publishing-words.constant";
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
export { IDENTITY_BOOTSTRAP_SETTINGS } from "#core/constants/identity-bootstrap-settings.constant";
export { identityApplyPlan } from "#core/functions/identity-apply-plan.function";
export type { IdentityApplyPlan } from "#core/types/identity-apply-plan.type";
export type { IdentityAppSpec } from "#core/types/identity-app-spec.type";
export type { IdentityAppLive } from "#core/types/identity-app-live.type";
export type { IdentityEventsSpec } from "#core/types/identity-events-spec.type";
export type { ServicePrincipalRow } from "#core/types/service-principal-row.type";
export { WORKER_VERSION } from "#core/constants/worker-version.constant";
export { WORKERS_SERVICE_CONFIG } from "#core/constants/workers-service-config.constant";
export { WORKERS_PACKAGE_PRESETS } from "#core/constants/workers-package-presets.constant";
export type { WorkersPackagePreset } from "#core/types/workers-package-preset.type";
export { WORKER_BUILD_FACTS_SCHEMA } from "#core/constants/worker-build-facts-schema.constant";
export { WORKER_SERVICE_SETTINGS_SCHEMA } from "#core/constants/worker-service-settings-schema.constant";
export { WORKER_SERVICE_FILES } from "#core/constants/worker-service-files.constant";
export { WORKER_DEV_SETTINGS } from "#core/constants/worker-dev-settings.constant";
export { DevServiceRuntime } from "#core/enums/dev-service-runtime.enum";
export { devServiceRuntimeOf } from "#core/functions/dev-service-runtime-of.function";
export { WORKER_SERVICE_PROBES } from "#core/constants/worker-service-probes.constant";
export { WORKER_GATEWAY } from "#core/constants/worker-gateway.constant";
export { WORKER_GATEWAY_SETTINGS_SCHEMA } from "#core/constants/worker-gateway-settings-schema.constant";
export { GATEWAY_MOUNT_PATTERN } from "#core/constants/gateway-mount-pattern.constant";
export { checkWorkersGateway } from "#core/functions/check-workers-gateway.function";
export { gatewayRoutesOf } from "#core/functions/gateway-routes-of.function";
export { isPrivateWorkerMember } from "#core/functions/is-private-worker-member.function";
export { gatewayBindingOf } from "#core/functions/gateway-binding-of.function";
export { gatewayPlanOf } from "#core/functions/gateway-plan-of.function";
export { gatewayWorkerNameOf } from "#core/functions/gateway-worker-name-of.function";
export { renderGatewayConfig } from "#core/functions/render-gateway-config.function";
export type { GatewayExporter } from "#core/types/gateway-exporter.type";
export type { GatewayPlan } from "#core/types/gateway-plan.type";
export type { CloudflareWorkersSettings } from "#core/types/cloudflare-workers-settings.type";
export type { GatewayRoute } from "#core/types/gateway-route.type";
export type { WorkerGatewaySettings } from "#core/types/worker-gateway-settings.type";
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
export { TRANSIENT_PLATFORM_ERRORS } from "#core/constants/transient-platform-errors.constant";
export { transientReasonOf } from "#core/functions/transient-reason-of.function";
export type { TransientPlatformError } from "#core/types/transient-platform-error.type";
export { checkSecretsStoreSync } from "#core/functions/check-secrets-store-sync.function";
export { secretsStoreSyncLines } from "#core/functions/secrets-store-sync-lines.function";
export { secretsStoreRequirementsOf } from "#core/functions/secrets-store-requirements-of.function";
export { secretsStoreNamesOf } from "#core/functions/secrets-store-names-of.function";
export { checkSecretsStoreEnvironments } from "#core/functions/check-secrets-store-environments.function";
export { SECRETS_STORE_NAME_PATTERN } from "#core/constants/secrets-store-name-pattern.constant";
export { SECRETS_STORE_NAME_RULE } from "#core/constants/secrets-store-name-rule.constant";
export type { SecretsStoreRequirement } from "#core/types/secrets-store-requirement.type";
export type { SecretsStoreBinding } from "#core/types/secrets-store-binding.type";
export type { SecretsStoreSyncReport } from "#core/types/secrets-store-sync-report.type";
export { CUTOVER_CONSOLES } from "#core/constants/cutover-consoles.constant";
export { cutoverChecklist } from "#core/functions/cutover-checklist.function";
export { renderCutoverChecklist } from "#core/functions/render-cutover-checklist.function";
export type { CutoverChecklistItem } from "#core/types/cutover-checklist-item.type";
export type { CutoverSources } from "#core/types/cutover-sources.type";
export { renderWorkerBuildConfig } from "#core/functions/render-worker-build-config.function";
export { renderWorkerDevConfig } from "#core/functions/render-worker-dev-config.function";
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
export { RunwayComposeFailedError } from "#core/errors/runway-compose-failed.error";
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
export { checkServiceDestinations } from "#core/functions/check-service-destinations.function";
export { checkRuntimeOnlyConfig } from "#core/functions/check-runtime-only-config.function";
export { checkRegions } from "#core/functions/check-regions.function";
export { checkZoneOwners } from "#core/functions/check-zone-owners.function";
export { compareWithDefaults } from "#core/functions/compare-with-defaults.function";
export { createExtensionsScript } from "#core/functions/create-extensions-script.function";
export { deploy } from "#core/functions/deploy.function";
export { deployTargets } from "#core/functions/deploy-targets.function";
export { devComposeOf } from "#core/functions/dev-compose-of.function";
export { builderDockerfileOf } from "#core/functions/builder-dockerfile-of.function";
export { composeDeployOf } from "#core/functions/compose-deploy-of.function";
export { composeStackRenderOf } from "#core/functions/compose-stack-render-of.function";
export { composeStackSettingsOf } from "#core/functions/compose-stack-settings-of.function";
export { composeStacksOf } from "#core/functions/compose-stacks-of.function";
export { composeMembersOf } from "#core/functions/compose-members-of.function";
export { composeSecretNamesOf } from "#core/functions/compose-secret-names-of.function";
export { databaseRolesSqlOf } from "#core/functions/database-roles-sql-of.function";
export { imageDockerfileOf } from "#core/functions/image-dockerfile-of.function";
export { runtimeConfigOf } from "#core/functions/runtime-config-of.function";
export { secretsFileOf } from "#core/functions/secrets-file-of.function";
export { devPorts } from "#core/functions/dev-ports.function";
export { mobileIdsOf } from "#core/functions/mobile-ids-of.function";
export { parseRunway } from "#core/functions/parse-runway.function";
export { plannedDestinations } from "#core/functions/planned-destinations.function";
export { plannedExtensions } from "#core/functions/planned-extensions.function";
export { plannedServiceDestinations } from "#core/functions/planned-service-destinations.function";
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
export { renderStaticSiteWranglerConfig } from "#core/functions/render-static-site-wrangler.function";
export type { RenderStaticSiteWranglerOptions } from "#core/types/render-static-site-wrangler-options.type";
export { FUMADOCS_DEFAULTS } from "#core/constants/fumadocs-defaults.constant";
export { FUMADOCS_SETTINGS_SCHEMA } from "#core/constants/fumadocs-settings-schema.constant";
export { STATIC_SITE_FIELDS_SCHEMA } from "#core/constants/static-site-fields-schema.constant";
export { STATIC_SITE_SETTINGS_SCHEMA } from "#core/constants/static-site-settings-schema.constant";
export { STATIC_SITE_WRANGLER_PATH } from "#core/constants/static-site-wrangler-path.constant";
export type { FumadocsSettings } from "#core/types/fumadocs-settings.type";
export type { StaticSiteMemberSettings } from "#core/types/static-site-member-settings.type";
export type { StaticSiteSettings } from "#core/types/static-site-settings.type";
export { renderWranglerConfig } from "#core/functions/render-wrangler-config.function";
export { runwayJsonSchema } from "#core/functions/runway-json-schema.function";
export { unusedCloudOptIns } from "#core/functions/unused-cloud-opt-ins.function";
export { workerSettingsOf } from "#core/functions/worker-settings-of.function";
export { updateFeed } from "#core/functions/update-feed.function";
export { withDeployLock } from "#core/functions/with-deploy-lock.function";
export { AppleDeveloper } from "#core/ports/apple-developer.port";
export { ComposeHost } from "#core/ports/compose-host.port";
export { ExpoProjects } from "#core/ports/expo-projects.port";
export { Firebase } from "#core/ports/firebase.port";
export { GoogleCloud } from "#core/ports/google-cloud.port";
export { IdentityProviderAdmin } from "#core/ports/identity-provider-admin.port";
export { PlayConsole } from "#core/ports/play-console.port";
export { PreviewDatabaseBrancher } from "#core/ports/preview-database-brancher.port";
export { RunwayProvider } from "#core/ports/runway-provider.port";
export { SentryProjects } from "#core/ports/sentry-projects.port";
export { ServiceAccounts } from "#core/ports/service-accounts.port";
export { SmokeDriver } from "#core/ports/smoke-driver.port";
export { TunnelIngress } from "#core/ports/tunnel-ingress.port";
export { VaultReader } from "#core/ports/vault-reader.port";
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
export type { ComposeBuildFacts } from "#core/types/compose-build-facts.type";
export type { ComposeMember } from "#core/types/compose-member.type";
export type { ComposeDeployDocument } from "#core/types/compose-deploy-document.type";
export type { ComposeDeployInput } from "#core/types/compose-deploy-input.type";
export type { ComposeDeployPlan } from "#core/types/compose-deploy-plan.type";
export type { ComposeHostState } from "#core/types/compose-host-state.type";
export type { ComposeIngressRule } from "#core/types/compose-ingress-rule.type";
export type { ComposeServiceState } from "#core/types/compose-service-state.type";
export type { ComposeStackDocument } from "#core/types/compose-stack-document.type";
export type { ComposeStackPlan } from "#core/types/compose-stack-plan.type";
export type { ComposeStackRender } from "#core/types/compose-stack-render.type";
export type { ComposeStackResult } from "#core/types/compose-stack-result.type";
export type { ComposeStackSettings } from "#core/types/compose-stack-settings.type";
export type { ComposeUpResult } from "#core/types/compose-up-result.type";
export type { ComposeDeployService } from "#core/types/compose-deploy-service.type";
export type { ComposeIssue } from "#core/types/compose-issue.type";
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

// Figentra Data: self-hosted Postgres provisioned by Runway (ADR 0544, STA-3616).
export { DATA_CLUSTER_SCHEMA } from "#core/constants/data-cluster-schema.constant";
export { DATA_DATABASE_SCHEMA } from "#core/constants/data-database-schema.constant";
export { DATA_DEFAULTS } from "#core/constants/data-defaults.constant";
export { DATA_SERVER_PARAMETERS } from "#core/constants/data-server-parameters.constant";
export { DataChangeKind } from "#core/enums/data-change-kind.enum";
export { DataRoleKind } from "#core/enums/data-role-kind.enum";
export { PigstyRtoProfile } from "#core/enums/pigsty-rto-profile.enum";
export { PoolMode } from "#core/enums/pool-mode.enum";
export { applyData } from "#core/functions/apply-data.function";
export { assertExtensionAllowed } from "#core/functions/assert-extension-allowed.function";
export { dataDatabaseName } from "#core/functions/data-database-name.function";
export { dataRestorePlan } from "#core/functions/data-restore-plan.function";
export { dataSecretNames } from "#core/functions/data-secret-names.function";
export { dataSpecsOf } from "#core/functions/data-specs-of.function";
export { dataTargetsOf } from "#core/functions/data-targets-of.function";
export { deployConfirmation } from "#core/functions/deploy-confirmation.function";
// The vault stage (STA-3858): provision the project and folders, make the declared secrets exist once.
export { SECRET_GENERATORS } from "#core/constants/secret-generators.constant";
export { VAULT_DEFAULTS } from "#core/constants/vault-defaults.constant";
export { SecretFormat } from "#core/enums/secret-format.enum";
export { SecretsStore } from "#core/ports/secrets-store.port";
export { VaultProvisioner } from "#core/ports/vault-provisioner.port";
export { defaultGeneratorContext } from "#core/functions/default-generator-context.function";
export { generateSecret } from "#core/functions/generate-secret.function";
export { ensureGeneratedSecrets } from "#core/functions/ensure-generated-secrets.function";
export { provisionVault } from "#core/functions/provision-vault.function";
export { vaultChangeLine } from "#core/functions/vault-change-line.function";
export { vaultLayoutOf } from "#core/functions/vault-layout-of.function";
export { nextWindowStart } from "#core/functions/next-window-start.function";
export { parseDataCluster } from "#core/functions/parse-data-cluster.function";
export { parseDataDatabase } from "#core/functions/parse-data-database.function";
export { parsePigstyInventory } from "#core/functions/parse-pigsty-inventory.function";
export { planData } from "#core/functions/plan-data.function";
export { readDataLive } from "#core/functions/read-data-live.function";
export { renderDataCluster } from "#core/functions/render-data-cluster.function";
export { renderPigstyInventory } from "#core/functions/render-pigsty-inventory.function";
export { rotateData } from "#core/functions/rotate-data.function";
export { retireData } from "#core/functions/retire-data.function";
export { rotateDataLogin } from "#core/functions/rotate-data-login.function";
export { DatabaseBackups } from "#core/ports/database-backups.port";
export { DatabaseCluster } from "#core/ports/database-cluster.port";
export { DatabaseProvisioner } from "#core/ports/database-provisioner.port";
export { HyperdriveConfigs } from "#core/ports/hyperdrive-configs.port";
// The Cloudflare account resources of `runway resources` (STA-3856).
export { CloudflareResources } from "#core/ports/cloudflare-resources.port";
export { CloudflareResourceKind } from "#core/enums/cloudflare-resource-kind.enum";
export { cloudflareResourcePlanOf } from "#core/functions/cloudflare-resource-plan-of.function";
export type { CloudflareResourceMember } from "#core/types/cloudflare-resource-member.type";
export type { CloudflareResourcePlan } from "#core/types/cloudflare-resource-plan.type";
export type { CloudflareResourceSpec } from "#core/types/cloudflare-resource-spec.type";
export type { KvNamespaceRef } from "#core/types/kv-namespace-ref.type";
export type { BackupStatus } from "#core/types/backup-status.type";
export type { ClusterImport } from "#core/types/cluster-import.type";
export type { ClusterRender } from "#core/types/cluster-render.type";
export type { ClusterState } from "#core/types/cluster-state.type";
export type { DataApplyReport } from "#core/types/data-apply-report.type";
export type { DataCluster } from "#core/types/data-cluster.type";
export type { DataDatabase } from "#core/types/data-database.type";
export type { DataDeclaration } from "#core/types/data-declaration.type";
export type { DataLive } from "#core/types/data-live.type";
export type { DataPlan } from "#core/types/data-plan.type";
export type { DataPlanLine } from "#core/types/data-plan-line.type";
export type { DataPorts } from "#core/types/data-ports.type";
export type { DataSecretNames } from "#core/types/data-secret-names.type";
export type { DataSpecs } from "#core/types/data-specs.type";
export type { DataTarget } from "#core/types/data-target.type";
export type { DatabaseRef } from "#core/types/database-ref.type";
export type { DatabaseSpec } from "#core/types/database-spec.type";
export type { DatabaseState } from "#core/types/database-state.type";
export type { DeletionConfirmation } from "#core/types/deletion-confirmation.type";
export type { DrillReport } from "#core/types/drill-report.type";
export type { DrillRequest } from "#core/types/drill-request.type";
export type { EnsureOutcome } from "#core/types/ensure-outcome.type";
export type { ExtensionSpec } from "#core/types/extension-spec.type";
export type { GrantSpec } from "#core/types/grant-spec.type";
export type { DataClusterHealth } from "#core/types/data-cluster-health.type";
export type { HyperdriveRef } from "#core/types/hyperdrive-ref.type";
export type { HyperdriveSpec } from "#core/types/hyperdrive-spec.type";
export type { HyperdriveState } from "#core/types/hyperdrive-state.type";
export type { MaintenanceWindow } from "#core/types/maintenance-window.type";
export type { NodeRef } from "#core/types/node-ref.type";
export type { RestoreRequest } from "#core/types/restore-request.type";
export type { DataRoleRef } from "#core/types/data-role-ref.type";
export type { RoleSpec } from "#core/types/role-spec.type";
export type { RotationRecord } from "#core/types/rotation-record.type";
export type { SchemaSpec } from "#core/types/schema-spec.type";
export type { SettingChange } from "#core/types/setting-change.type";
export type { SettingsOutcome } from "#core/types/settings-outcome.type";
export type { SwitchoverRecord } from "#core/types/switchover-record.type";
export type { VaultTarget } from "#core/types/vault-target.type";
export type { SecretGenerator } from "#core/types/secret-generator.type";
export type { SecretGeneratorContext } from "#core/types/secret-generator-context.type";
export type { VaultChange } from "#core/types/vault-change.type";
export type { VaultIdentityGrant } from "#core/types/vault-identity-grant.type";
export type { VaultLayout } from "#core/types/vault-layout.type";
export type { VaultLocation } from "#core/types/vault-location.type";
export type { VaultPorts } from "#core/types/vault-ports.type";
export type { VaultProject } from "#core/types/vault-project.type";
export type { VaultRunOptions } from "#core/types/vault-run-options.type";
export type { VaultSecretSpec } from "#core/types/vault-secret-spec.type";
export type { VaultStoreCopy } from "#core/types/vault-store-copy.type";
export type { VaultFolderState } from "#core/types/vault-folder-state.type";

// DNS of the hosts Runway provisions: tunnel hostnames' CNAMEs and ingress rules (STA-3856).
export { RUNWAY_DNS } from "#core/constants/runway-dns.constant";
export { DnsChangeKind } from "#core/enums/dns-change-kind.enum";
export { dnsMarkOf } from "#core/functions/dns-mark-of.function";
export { dnsOwnerOf } from "#core/functions/dns-owner-of.function";
export { dnsPlanLines } from "#core/functions/dns-plan-lines.function";
export { planDns } from "#core/functions/plan-dns.function";
export { tunnelHostsOf } from "#core/functions/tunnel-hosts-of.function";
export { DnsRecords } from "#core/ports/dns-records.port";
export { TunnelConfigs } from "#core/ports/tunnel-configs.port";
export type { DnsChange } from "#core/types/dns-change.type";
export type { DnsLive } from "#core/types/dns-live.type";
export type { DnsPlan } from "#core/types/dns-plan.type";
export type { DnsRecord } from "#core/types/dns-record.type";
export type { TunnelConfig } from "#core/types/tunnel-config.type";
export type { TunnelHost } from "#core/types/tunnel-host.type";
export type { TunnelIngressRule } from "#core/types/tunnel-ingress-rule.type";
