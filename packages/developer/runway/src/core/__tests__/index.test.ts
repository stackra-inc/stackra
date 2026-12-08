/**
 * Stackra file contract:
 * Purpose: the consumer contract of the `.` entry: every value the template imports from `@stackra/runway`
 *          (`baseUrlOf`, `devPorts`, `updateFeed`) and the registry row's schemas check, JSON Schema derivation,
 *          placement and dev port checks, enums and errors are exported, nothing else is (the zod schemas and the facts reader stay
 *          internal), and the public types resolve.
 * Boundary: test only; imports the stand-in barrel through its `#core` alias.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0294 (decision 15).
 */
import type { Url } from "@stackra/contracts";
import { describe, expect, expectTypeOf, it } from "@stackra/testing";

import * as runway from "#core/index";
import type {
  AppRunway,
  DevPorts,
  PlacementIssue,
  PortIssue,
  RegionIssue,
  RootRunway,
  RunwayDocument,
  RunwayFacts,
  RunwayIssue,
  RunwayRegion,
  ServiceRunway,
} from "#core/index";

describe("@stackra/runway", () => {
  it("exports exactly its values", () => {
    expect(Object.keys(runway).sort()).toEqual([
      "APPLE_TEAM_TYPES",
      "APPROVED_POSTGRES_EXTENSIONS",
      "AppleCapability",
      "AppleDeveloper",
      "CLOUDFLARE_WFP_SETTINGS_SCHEMA",
      "CacheEviction",
      "CacheMode",
      "DEV_INFRA_KINDS",
      "DIRECT_DATABASE_URL_VARIABLE",
      "DeployKind",
      "EAS_SEQUENCE",
      "ENGINE_BLOCK_REMOVED",
      "EasSequenceStep",
      "EnvironmentTier",
      "ExpoProjects",
      "Firebase",
      "GoogleCloud",
      "GoogleProjectState",
      "HostingPreset",
      "OnboardStepState",
      "PLANNED_DESTINATIONS",
      "PROD_WATCH_DEFAULTS",
      "PlayConsole",
      "PostgresExtension",
      "PreviewDatabaseBrancher",
      "PreviewDatabaseSource",
      "REGION_PRESETS",
      "RUNWAY_DEFAULTS",
      "RegionKey",
      "RequirementEngine",
      "ResourceKind",
      "ResourceSize",
      "RunwayCloud",
      "RunwayConfig",
      "RunwayConfig$",
      "RunwayDeployFailedError",
      "RunwayEnvironment",
      "RunwayImageRejectedError",
      "RunwayInvalidError",
      "RunwayKeyLevel",
      "RunwayKind",
      "RunwayLockedError",
      "RunwayProvider",
      "RunwaySmokeFailedError",
      "RunwayUnresolvedError",
      "RunwayValueSource",
      "SERVICE_PRINCIPAL_SETTINGS",
      "STACKRA_LINE_OWNER",
      "SentryProjects",
      "ServiceAccounts",
      "SmokeDriver",
      "TIER_SIZES",
      "TopologyMode",
      "VaultWriter",
      "WFP_TAGS",
      "WORKERS_SERVICE_CONFIG",
      "WORKER_BUILD_FACTS_SCHEMA",
      "WORKER_BUNDLE_FACTS_SCHEMA",
      "WORKER_BUNDLE_FILES",
      "WORKER_SERVICE_FILES",
      "WORKER_SERVICE_PROBES",
      "WORKER_SERVICE_SETTINGS_SCHEMA",
      "WORKER_VERSION",
      "WorkerPreset",
      "WorkerVersionProof",
      "WorkersForPlatforms",
      "appleTeamEnvOf",
      "baseUrlOf",
      "checkActionStores",
      "checkDestinations",
      "checkEnvironmentRegion",
      "checkHosts",
      "checkPlacement",
      "checkPorts",
      "checkRegions",
      "checkRequires",
      "checkRuntimeOnlyConfig",
      "checkZoneOwners",
      "compareWithDefaults",
      "createExtensionsScript",
      "deploy",
      "deployTargets",
      "deprecatedFields",
      "devComposeOf",
      "devPorts",
      "diffWorkerSettings",
      "durableObjectMigrationsOf",
      "durableObjectTag",
      "easPreflight",
      "environmentSizesOf",
      "holdsEngineBlock",
      "mergeWorkerBuildFacts",
      "mobileIdsOf",
      "parseRunway",
      "plannedDestinations",
      "plannedExtensions",
      "poolMaxOf",
      "previewDatabaseOf",
      "previewSeedStep",
      "prodWatchPlan",
      "prodWatchUnits",
      "productOf",
      "promote",
      "queueNamePrefixOf",
      "regionsOf",
      "renderResolvedRunway",
      "renderWfpMetadata",
      "renderWorkerBindings",
      "renderWorkerBuildConfig",
      "renderWorkerBundleEntry",
      "renderWorkerServiceConfig",
      "renderWranglerConfig",
      "resolveMemberRunway",
      "resolveRegion",
      "resolveRootRunway",
      "rollback",
      "runtimeOnlyFields",
      "runwayJsonSchema",
      "servedVersionProblem",
      "serviceAccountNameOf",
      "servicePrincipalPlan",
      "servicePrincipalRowsOf",
      "surfaceHosts",
      "unusedCloudOptIns",
      "updateFeed",
      "wfpOwnerIssuesOf",
      "wfpScriptIdsOf",
      "wfpSecretNamesOf",
      "withDeployLock",
      "workerNameOf",
      "workerServiceSteps",
      "workerSettingsOf",
    ]);
  });

  it("types the template's reader calls", () => {
    expectTypeOf(runway.baseUrlOf).parameters.toEqualTypeOf<[member: string]>();
    expectTypeOf(runway.baseUrlOf).returns.toEqualTypeOf<Url>();
    expectTypeOf(runway.devPorts).returns.toEqualTypeOf<DevPorts>();
    expectTypeOf(runway.updateFeed).returns.toEqualTypeOf<Url | null>();
  });

  it("resolves the public types", () => {
    expectTypeOf<RunwayDocument["root"]>().toEqualTypeOf<RootRunway>();
    expectTypeOf<RunwayDocument["app"]>().toEqualTypeOf<AppRunway>();
    expectTypeOf<RunwayDocument["service"]>().toEqualTypeOf<ServiceRunway>();
    expectTypeOf<RunwayFacts["lane"]>().toEqualTypeOf<number>();
    expectTypeOf<RunwayIssue["path"]>().toEqualTypeOf<string>();
    expectTypeOf<PlacementIssue["subject"]>().toEqualTypeOf<string>();
    expectTypeOf<PortIssue["code"]>().toEqualTypeOf<"duplicate_port" | "port_out_of_range">();
    expectTypeOf<RegionIssue["code"]>().toEqualTypeOf<
      "unknown_region" | "cloud_unconfigured" | "unknown_account"
    >();
    expectTypeOf(runway.regionsOf).returns.toEqualTypeOf<RunwayRegion[]>();
    expectTypeOf(runway.resolveRegion).returns.toEqualTypeOf<RunwayRegion | undefined>();
    expectTypeOf<RunwayRegion["cloud"]>().toEqualTypeOf<"aws" | "gcp">();
  });
});
