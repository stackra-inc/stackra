/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `.` entry of @stackra/gen, the pure compiler (identities, the manifest and its checks,
 *          the shape compiler, wiring, the member module, entries, the entity files, registrations, boot, the inbound
 *          webhook route, a service's HTTP adapter (`emitEncoreHttp`, STA-1385) and Encore database (`emitEncoreDatabase`, stackra-250), prefixes, an app's route tables and
 *          blocks (with `registerResources` and the resource label keys), a service's Encore wiring suite and the config
 *          that runs it (`emitEncoreWiringTest`, `ENCORE_WIRING_TEST`, `ENCORE_WIRING_CONFIG`, STA-2838), the generated service clients, the setting keys
 *          (`#stackra/settings`, stackra-209), the class-component facade (`#stackra/ui`, STA-2069), the tool configs,
 *          the product's API gateway Worker (`emitGatewayWorker`, `GATEWAY_FILES`, STA-3827),
 *          the openapi projection, the docs-site target, its `DocsConfig` base and the docs member's `navigationOfMeta`, the public id prefix registry and
 *          `stackra db diff`'s expected schema, comparison and type map (STA-1808), the IR types, the surface targets and the extension bundle's modulepreload list), until `stackra gen` writes the
 *          entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. Isomorphic: no file system and no TypeScript host here; those
 *           are `./node`. The case helpers, the import printer and the emitters' path helpers stay internal.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision; ADR 0127 2026-10-24 note (`ir`
 *                     and `source` fold into gen); ADR 0438 (the slot and fill IR types, stackra-03); ADR 0436 (surface targets, the
 *                     extension bundle manifest and `modulepreloadOf`, stackra-04); ADR 0336 (`additionsOf`,
 *                     `AdditionEntry`, stackra-64); ADR 0452 (the system graph: `memberGraphOf`, `systemGraph`,
 *                     `GRAPH_NOTICE` and the graph types, stackra-59); ADR 0470 (`reportsOf`, `emitReports`,
 *                     stackra-389); ADR 0490 (`clientToolsOf`, `emitClientTools`, STA-1631).
 */
export { DocsConfig } from "#core/bases/docs-config.base";
export { BUILD_MIGRATOR_SOURCE } from "#core/constants/build-migrator-source.constant";
export { CLIENTS_SPECIFIER } from "#core/constants/clients-specifier.constant";
export { DOCS_APP_SOURCE } from "#core/constants/docs-app-source.constant";
export { DOCS_CONFIG_FILE } from "#core/constants/docs-config-file.constant";
export { DOCS_MEMBER_SOURCE } from "#core/constants/docs-member-source.constant";
export { DOCS_SITE_DIR } from "#core/constants/docs-site-dir.constant";
export { EFFECT_TAGS } from "#core/constants/effect-tags.constant";
export { ERROR_CODES } from "#core/constants/error-codes.constant";
export { ERROR_CODES_PAGE } from "#core/constants/error-codes-page.constant";
export { ENCORE_SERVICES_DIR } from "#core/constants/encore-services-dir.constant";
export { ENCORE_WIRING_CONFIG } from "#core/constants/encore-wiring-config.constant";
export { ENCORE_WIRING_TEST } from "#core/constants/encore-wiring-test.constant";
export { GRAPH_NOTICE } from "#core/constants/graph-notice.constant";
export { GENERATED_NOTICE } from "#core/constants/generated-notice.constant";
export { INTEGRATION_ROLES } from "#core/constants/integration-roles.constant";
export { GENERATED_GLOBS } from "#core/constants/generated-globs.constant";
export { MANIFEST_NOTICE } from "#core/constants/manifest-notice.constant";
export { MIGRATION_SAFETY_FILE } from "#core/constants/migration-safety-file.constant";
export { MIGRATIONS_DIR } from "#core/constants/migrations-dir.constant";
export { SCOPE_OWNER_TRAITS } from "#core/constants/scope-owner-traits.constant";
export { TRAIT_COLUMNS } from "#core/constants/trait-columns.constant";
export { PUBLIC_ID_PREFIXES } from "#core/constants/public-id-prefixes.constant";
export { RUNWAY_ENGINE_BLOCK_REMOVED } from "#core/constants/runway-engine-block-removed.constant";
export { TYPECHECK_TSCONFIG } from "#core/constants/typecheck-tsconfig.constant";
export { actionKey } from "#core/functions/action-key.function";
export { additionsOf } from "#core/functions/additions-of.function";
export { diffSchemas } from "#core/functions/diff-schemas.function";
export { blockKey } from "#core/functions/block-key.function";
export { buildManifest } from "#core/functions/build-manifest.function";
export { checkActionFirst } from "#core/functions/check-action-first.function";
export { unboundPorts } from "#core/functions/unbound-ports.function";
export { checkDataClasses } from "#core/functions/check-data-classes.function";
export { checkEncryptedFields } from "#core/functions/check-encrypted-fields.function";
export { checkEncoreEndpoints } from "#core/functions/check-encore-endpoints.function";
export { checkPersonalData } from "#core/functions/check-personal-data.function";
export { checkEndpoints } from "#core/functions/check-endpoints.function";
export { checkIdentityLock } from "#core/functions/check-identity-lock.function";
export { checkModelScope } from "#core/functions/check-model-scope.function";
export { checkApproval } from "#core/functions/check-approval.function";
export { checkCallShape } from "#core/functions/check-call-shape.function";
export { checkQueryCache } from "#core/functions/check-query-cache.function";
export { checkSurfaces } from "#core/functions/check-surfaces.function";
export { classifyMigrationStatement } from "#core/functions/classify-migration-statement.function";
export { classifyMigrations } from "#core/functions/classify-migrations.function";
export { compareManifests } from "#core/functions/compare-manifests.function";
export { configKeyOf } from "#core/functions/config-key-of.function";
export { defaultEncoreName } from "#core/functions/default-encore-name.function";
export { deriveEndpoint } from "#core/functions/derive-endpoint.function";
export { driverName } from "#core/functions/driver-name.function";
export { egressOf } from "#core/functions/egress-of.function";
export { emitBlocks } from "#core/functions/emit-blocks.function";
export { emitBoot } from "#core/functions/emit-boot.function";
export { clientToolsOf } from "#core/functions/client-tools-of.function";
export { emitClientTools } from "#core/functions/emit-client-tools.function";
export { emitClients } from "#core/functions/emit-clients.function";
export { emitDocsSite } from "#core/functions/emit-docs-site.function";
export { navigationOfMeta } from "#core/functions/navigation-of-meta.function";
export { emitEncoreBuckets } from "#core/functions/emit-encore-buckets.function";
export { emitEncoreCache } from "#core/functions/emit-encore-cache.function";
export { emitEncoreCronJobs } from "#core/functions/emit-encore-cron-jobs.function";
export { emitEncoreDatabase } from "#core/functions/emit-encore-database.function";
export { emitEncoreHttp } from "#core/functions/emit-encore-http.function";
export { emitEncoreQueues } from "#core/functions/emit-encore-queues.function";
export { emitEncoreSecrets } from "#core/functions/emit-encore-secrets.function";
export { WORKER_DURABLE_OBJECT_CLASSES } from "#core/constants/worker-durable-object-classes.constant";
export type { WorkerDurableObjectClass } from "#core/types/worker-durable-object-class.type";
export { WORKER_FILES } from "#core/constants/worker-files.constant";
export { WORKER_RESOURCE_BINDINGS } from "#core/constants/worker-resource-bindings.constant";
export { WORKER_TARGET_DEFAULTS } from "#core/constants/worker-target-defaults.constant";
export { emitWorkerBoot } from "#core/functions/emit-worker-boot.function";
export { emitWorkerEntry } from "#core/functions/emit-worker-entry.function";
export { emitWorkerFacts } from "#core/functions/emit-worker-facts.function";
export { emitWorkerFiles } from "#core/functions/emit-worker-files.function";
export { GATEWAY_FILES } from "#core/constants/gateway-files.constant";
export { emitGatewayWorker } from "#core/functions/emit-gateway-worker.function";
export type { GatewayWorkerPlan } from "#core/types/gateway-worker-plan.type";
export { emitWorkerRoutes } from "#core/functions/emit-worker-routes.function";
export { isWorkerLoadable } from "#core/functions/is-worker-loadable.function";
export { workerConfigValues } from "#core/functions/worker-config-values.function";
export { WORKER_CRON_DEFAULTS } from "#core/constants/worker-cron-defaults.constant";
export { WORKER_CRON_TASKS } from "#core/constants/worker-cron-tasks.constant";
export { checkWorkerCrons } from "#core/functions/check-worker-crons.function";
export { cronTriggerPlanOf } from "#core/functions/cron-trigger-plan-of.function";
export { workerCronsOf } from "#core/functions/worker-crons-of.function";
export { workerDurableObjectsOf } from "#core/functions/worker-durable-objects-of.function";
export { workerQueuesOf } from "#core/functions/worker-queues-of.function";
export { workerResourceBindingsOf } from "#core/functions/worker-resource-bindings-of.function";
export type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";
export type { WorkerResourceBinding } from "#core/types/worker-resource-binding.type";
export type { WorkerCronPlan } from "#core/types/worker-cron-plan.type";
export type { WorkerTargetIR } from "#core/types/worker-target-ir.type";
export { emitEntities } from "#core/functions/emit-entities.function";
export { emitExpoConfig } from "#core/functions/emit-expo-config.function";
export { emitEncoreWiringTest } from "#core/functions/emit-encore-wiring-test.function";
export { emitIsolationTest } from "#core/functions/emit-isolation-test.function";
export { emitI18n } from "#core/functions/emit-i18n.function";
export { emitQueues } from "#core/functions/emit-queues.function";
export { emitMigrationSafety } from "#core/functions/emit-migration-safety.function";
export { emitMigrations } from "#core/functions/emit-migrations.function";
export { encoreMigrationSql } from "#core/functions/encore-migration-sql.function";
export { checkMigrationLock } from "#core/functions/check-migration-lock.function";
export { emitMemberModule } from "#core/functions/emit-member-module.function";
export { emitPackageEntries } from "#core/functions/emit-package-entries.function";
export { emitPrefixes } from "#core/functions/emit-prefixes.function";
export { emitRegistrations } from "#core/functions/emit-registrations.function";
export { emitReports } from "#core/functions/emit-reports.function";
export { emitRoutes } from "#core/functions/emit-routes.function";
export { emitRuntimeEntries } from "#core/functions/emit-runtime-entries.function";
export { emitSchemas } from "#core/functions/emit-schemas.function";
export { emitSdks } from "#core/functions/emit-sdks.function";
export { emitSettings } from "#core/functions/emit-settings.function";
export { settingsKeyOf } from "#core/functions/settings-key-of.function";
export { settingsOf } from "#core/functions/settings-of.function";
export { settingTypeOf } from "#core/functions/setting-type-of.function";
export { emitSurfaceBundle } from "#core/functions/emit-surface-bundle.function";
export { emitToolConfigs } from "#core/functions/emit-tool-configs.function";
export { emitUiFacade } from "#core/functions/emit-ui-facade.function";
export { emitWebhooks } from "#core/functions/emit-webhooks.function";
export { emitWiring } from "#core/functions/emit-wiring.function";
export { encoreNameOf } from "#core/functions/encore-name-of.function";
export { encoreResourcesOf } from "#core/functions/encore-resources-of.function";
export { eventName } from "#core/functions/event-name.function";
export { expectedSchema } from "#core/functions/expected-schema.function";
export { folderKey } from "#core/functions/folder-key.function";
export { errorCodeDocs } from "#core/functions/error-code-docs.function";
export { errorCodeEntry } from "#core/functions/error-code-entry.function";
export { formatGenError } from "#core/functions/format-gen-error.function";
export { formatJson } from "#core/functions/format-json.function";
export { formatSchemaDifference } from "#core/functions/format-schema-difference.function";
export { generateMember } from "#core/functions/generate-member.function";
export { memberGraphOf } from "#core/functions/member-graph-of.function";
export { migrationId } from "#core/functions/migration-id.function";
export { migrationLockOf } from "#core/functions/migration-lock-of.function";
export { integrationKey } from "#core/functions/integration-key.function";
export { jsonSchemaOf } from "#core/functions/json-schema-of.function";
export { modelKey } from "#core/functions/model-key.function";
export { modulepreloadOf } from "#core/functions/modulepreload-of.function";
export { openApiOf } from "#core/functions/open-api-of.function";
export { postgresTypeAgrees } from "#core/functions/postgres-type-agrees.function";
export { postgresTypeOf } from "#core/functions/postgres-type-of.function";
export { traitColumnsOf } from "#core/functions/trait-columns-of.function";
export { orderMigrations } from "#core/functions/order-migrations.function";
export { permissionKey } from "#core/functions/permission-key.function";
export { portKey } from "#core/functions/port-key.function";
export { reportsOf } from "#core/functions/reports-of.function";
export { rootModuleOf } from "#core/functions/root-module-of.function";
export { routeKey } from "#core/functions/route-key.function";
export { sequenceKey } from "#core/functions/sequence-key.function";
export { surfacesOf } from "#core/functions/surfaces-of.function";
export { systemGraph } from "#core/functions/system-graph.function";
export { tableName } from "#core/functions/table-name.function";
export { toolHints } from "#core/functions/tool-hints.function";
export { toolName } from "#core/functions/tool-name.function";
export { webhookPath } from "#core/functions/webhook-path.function";
export type { AdditionEntry } from "#core/types/addition-entry.type";
export type { GeneratedGlob } from "#core/types/generated-glob.type";
export type { AnchorIR } from "#core/types/anchor-ir.type";
export type { ClassRef } from "#core/types/class-ref.type";
export type { ClientToolIR } from "#core/types/client-tool-ir.type";
export type { ClassValue } from "#core/types/class-value.type";
export type { ErrorCodeEntry } from "#core/types/error-code-entry.type";
export type { DeclaredClass } from "#core/types/declared-class.type";
export type { DeprecatedTraitIR } from "#core/types/deprecated-trait-ir.type";
export type { Endpoint } from "#core/types/endpoint.type";
export type { DocsGroup } from "#core/types/docs-group.type";
export type { DocsLink } from "#core/types/docs-link.type";
export type { DocsLocale } from "#core/types/docs-locale.type";
export type { DocsMetaInput } from "#core/types/docs-meta-input.type";
export type { DocsSiteInput } from "#core/types/docs-site-input.type";
export type { DocsSite } from "#core/types/docs-site.type";
export type { DocsSourcePaths } from "#core/types/docs-source-paths.type";
export type { DocsTab } from "#core/types/docs-tab.type";
export type { EntityIR } from "#core/types/entity-ir.type";
export type { ExtensionBundleManifest } from "#core/types/extension-bundle-manifest.type";
export type { EnumIR } from "#core/types/enum-ir.type";
export type { FacetUse } from "#core/types/facet-use.type";
export type { FieldDefault } from "#core/types/field-default.type";
export type { FieldIR } from "#core/types/field-ir.type";
export type { FieldRule } from "#core/types/field-rule.type";
export type { FileExports } from "#core/types/file-exports.type";
export type { GenError } from "#core/types/gen-error.type";
export type { GeneratedFile } from "#core/types/generated-file.type";
export type { ManifestBreak } from "#core/types/manifest-break.type";
export type { MemberGraph } from "#core/types/member-graph.type";
export type { MemberIR } from "#core/types/member-ir.type";
export type { LockedMigration } from "#core/types/locked-migration.type";
export type { MigrationSafetyClass } from "#core/types/migration-safety-class.type";
export type { MigrationSafety } from "#core/types/migration-safety.type";
export type { MigrationSafetyFinding } from "#core/types/migration-safety-finding.type";
export type { MigrationSafetyRow } from "#core/types/migration-safety-row.type";
export type { MigrationUnit } from "#core/types/migration-unit.type";
export type { OpenApiDocument } from "#core/types/open-api-document.type";
export type { QueueSettings } from "#core/types/queue-settings.type";
export type { RegexValue } from "#core/types/regex-value.type";
export type { RelationIR } from "#core/types/relation-ir.type";
export type { SchemaDifference } from "#core/types/schema-difference.type";
export type { SchemaSnapshot } from "#core/types/schema-snapshot.type";
export type { TraitColumns } from "#core/types/trait-columns.type";
export type { ShapeIR } from "#core/types/shape-ir.type";
export type { SlotFillIR } from "#core/types/slot-fill-ir.type";
export type { SlotIR } from "#core/types/slot-ir.type";
export type { SurfaceTarget } from "#core/types/surface-target.type";
export type { SystemGraph } from "#core/types/system-graph.type";
export type { GraphEdge } from "#core/types/graph-edge.type";
export type { GraphFlow } from "#core/types/graph-flow.type";
export type { GraphNode } from "#core/types/graph-node.type";
export type { TokenRef } from "#core/types/token-ref.type";
export type { ToolHints } from "#core/types/tool-hints.type";
export type { TypeDesc } from "#core/types/type-desc.type";
// The CronJob names live in @stackra/support, so @stackra/scheduler reads them at run time without gen (STA-3273).
export { cronJobId, memberCronJobId, schedulesCronJobId } from "@stackra/support";
