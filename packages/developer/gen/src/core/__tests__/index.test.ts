/**
 * Stackra file contract:
 * Purpose: the consumer contract of the `.` entry: the pure compiler (identities, manifest and its checks, shape
 *          compiler, wiring, member module, entries, entities, registrations, boot, webhooks, prefixes, routes, blocks,
 *          generated service clients, setting keys, tool configs, openapi projection, the prefix registry, the surface targets and
 *          the bundle modulepreload list, the model additions section, the system graph of ADR 0452) is exported and nothing
 *          internal is (the case helpers, the import printer, the platform evaluator, the emitters' path helpers), and
 *          the IR types resolve.
 * Boundary: test only; imports the stand-in barrel through its `#core` alias.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0294 (decision 15); ADR 0127 2026-10-24 note; plan item V13
 *                     (`RUNWAY_ENGINE_BLOCK_REMOVED`, the one refusal gen and the CLI share).
 */
import type { StackraManifest } from "@stackra/contracts";
import { describe, expect, expectTypeOf, it } from "@stackra/testing";

import * as gen from "#core/index";
import type {
  EntityIR,
  ErrorCodeEntry,
  GenError,
  GeneratedFile,
  MemberIR,
  RelationIR,
  ShapeIR,
  TypeDesc,
} from "#core/index";

describe("@stackra/gen", () => {
  it("exports exactly its values", () => {
    expect(Object.keys(gen).sort()).toEqual([
      "BUILD_MIGRATOR_SOURCE",
      "CLIENTS_SPECIFIER",
      "DOCS_APP_SOURCE",
      "DOCS_CONFIG_FILE",
      "DOCS_MEMBER_SOURCE",
      "DOCS_SITE_DIR",
      "DocsConfig",
      "EFFECT_TAGS",
      "ENCORE_SERVICES_DIR",
      "ENCORE_WIRING_CONFIG",
      "ENCORE_WIRING_TEST",
      "ERROR_CODES",
      "ERROR_CODES_PAGE",
      "GATEWAY_FILES",
      "GENERATED_NOTICE",
      "GRAPH_NOTICE",
      "INTEGRATION_ROLES",
      "MANIFEST_NOTICE",
      "MIGRATIONS_DIR",
      "MIGRATION_SAFETY_FILE",
      "PUBLIC_ID_PREFIXES",
      "RUNWAY_ENGINE_BLOCK_REMOVED",
      "SCOPE_OWNER_TRAITS",
      "TRAIT_COLUMNS",
      "TYPECHECK_TSCONFIG",
      "WORKER_CRON_DEFAULTS",
      "WORKER_CRON_TASKS",
      "WORKER_DURABLE_OBJECT_CLASSES",
      "WORKER_FILES",
      "WORKER_RESOURCE_BINDINGS",
      "WORKER_TARGET_DEFAULTS",
      "actionKey",
      "additionsOf",
      "blockKey",
      "buildManifest",
      "checkActionFirst",
      "checkApproval",
      "checkCallShape",
      "checkDataClasses",
      "checkEncoreEndpoints",
      "checkEncryptedFields",
      "checkEndpoints",
      "checkIdentityLock",
      "checkMigrationLock",
      "checkModelScope",
      "checkPersonalData",
      "checkQueryCache",
      "checkSurfaces",
      "checkWorkerCrons",
      "classifyMigrationStatement",
      "classifyMigrations",
      "clientToolsOf",
      "compareManifests",
      "configKeyOf",
      "cronJobId",
      "cronTriggerPlanOf",
      "defaultEncoreName",
      "deriveEndpoint",
      "diffSchemas",
      "driverName",
      "egressOf",
      "emitBlocks",
      "emitBoot",
      "emitClientTools",
      "emitClients",
      "emitDocsSite",
      "emitEncoreBuckets",
      "emitEncoreCache",
      "emitEncoreCronJobs",
      "emitEncoreDatabase",
      "emitEncoreHttp",
      "emitEncoreQueues",
      "emitEncoreSecrets",
      "emitEncoreWiringTest",
      "emitEntities",
      "emitExpoConfig",
      "emitGatewayWorker",
      "emitI18n",
      "emitIsolationTest",
      "emitMemberModule",
      "emitMigrationSafety",
      "emitMigrations",
      "emitPackageEntries",
      "emitPrefixes",
      "emitQueues",
      "emitRegistrations",
      "emitReports",
      "emitRoutes",
      "emitRuntimeEntries",
      "emitSchemas",
      "emitSdks",
      "emitSettings",
      "emitSurfaceBundle",
      "emitToolConfigs",
      "emitUiFacade",
      "emitWebhooks",
      "emitWiring",
      "emitWorkerBoot",
      "emitWorkerEntry",
      "emitWorkerFacts",
      "emitWorkerFiles",
      "emitWorkerRoutes",
      "encoreMigrationSql",
      "encoreNameOf",
      "encoreResourcesOf",
      "errorCodeDocs",
      "errorCodeEntry",
      "eventName",
      "expectedSchema",
      "folderKey",
      "formatGenError",
      "formatJson",
      "formatSchemaDifference",
      "generateMember",
      "integrationKey",
      "isWorkerLoadable",
      "jsonSchemaOf",
      "memberCronJobId",
      "memberGraphOf",
      "migrationId",
      "migrationLockOf",
      "modelKey",
      "modulepreloadOf",
      "navigationOfMeta",
      "openApiOf",
      "orderMigrations",
      "permissionKey",
      "portKey",
      "postgresTypeAgrees",
      "postgresTypeOf",
      "reportsOf",
      "rootModuleOf",
      "routeKey",
      "schedulesCronJobId",
      "sequenceKey",
      "settingTypeOf",
      "settingsKeyOf",
      "settingsOf",
      "surfacesOf",
      "systemGraph",
      "tableName",
      "toolHints",
      "toolName",
      "traitColumnsOf",
      "unboundPorts",
      "webhookPath",
      "workerConfigValues",
      "workerCronsOf",
      "workerDurableObjectsOf",
      "workerQueuesOf",
      "workerResourceBindingsOf",
    ]);
  });

  it("resolves its public types", () => {
    expectTypeOf(gen.generateMember)
      .returns.toHaveProperty("files")
      .toEqualTypeOf<readonly GeneratedFile[]>();
    expectTypeOf(gen.buildManifest)
      .returns.toHaveProperty("manifest")
      .toEqualTypeOf<StackraManifest>();
    expectTypeOf<MemberIR["errors"]>().toEqualTypeOf<readonly GenError[]>();
    expectTypeOf(gen.ERROR_CODES).toEqualTypeOf<readonly ErrorCodeEntry[]>();
    expectTypeOf<Extract<TypeDesc, { kind: "public_id" }>["prefix"]>().toEqualTypeOf<string>();
    expectTypeOf<ShapeIR["entity"]>().toEqualTypeOf<EntityIR | undefined>();
    expectTypeOf<EntityIR["relations"]>().toEqualTypeOf<readonly RelationIR[]>();
  });
});
