/**
 * Stackra file contract:
 * Purpose: the consumer contract of the `./node` entry: the template's Vite configs import `definesFor` and
 *          `devServer` from `@stackra/runway/node`; with `readRunway`, `runProgram`, the three provider drivers and the
 *          mobile job (`runMobileJob`, `capabilityConfig`, and its purpose string check: `checkPurposeStrings`,
 *          `purposeStringsOf`, `linkedNativeModules`, `LINKED_PURPOSE_STRINGS`, `BUNDLED_NATIVE_MODULES`), the brand step (`runBrandStep`, `committedBrandOutputs`,
 *          `BRAND_STEP_SETTINGS`) and the capture job (`screenshotCaptureJob`, `runScreenshotCapture`,
 *          `SCREENSHOT_CAPTURE_DEFAULTS`), the smoke step and its drivers (`smokePreview`, `PlaywrightSmokeDriver`, `MaestroSmokeDriver`,
 *          `ElectronSmokeDriver`), the launch check (`launchCheckJob`, `runLaunchCheck`, `LAUNCH_CHECK_DEFAULTS`) and the publish step (`publishProduct`, `publishShell`, `promoteCanary`,
 *          `canaryVerdict`, `checkShellCompatibility`, `checkOpsReview`, `platformRows`, `readBundles`, `uploadBundle`,
 *          `bundleSurfaces`, `EDGE_PUBLISH_SETTINGS`, `WranglerEdgeKvDriver`, `EdgeKvConfig`, `EdgeKvOptions`) those
 *          and Figentra Data's drivers, `runData`, the provisioner conformance suite (ADR 0544, STA-3616), the
 *          deploy's data step `deployData` (STA-3842), and the `cloudflare-wfp` provider with its `WorkersForPlatforms`
 *          drivers (`CloudflareWfpProviderDriver`, `CloudflareWorkersForPlatformsDriver`, `MemoryWorkersForPlatformsDriver`)
 *          are its only values, none of them shared with `.`, and the types resolve.
 * Boundary: test only; imports the stand-in barrels through their aliases.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0294 (decision 15); ADR 0439; ADR 0441; ADR 0436;
 *                     ADR 0437 (stackra-07).
 */
import { describe, expect, expectTypeOf, it } from "@stackra/testing";

import * as core from "#core/index";
import * as node from "#node/index";
import type {
  BrandStepRequest,
  CanaryPromotionRequest,
  CanaryVerdict,
  ProductPublishRequest,
  ProductPublishResult,
  BrandStepRun,
  DevServerOptions,
  MobileJobRequest,
  MobileJobResult,
  LaunchCheckJob,
  LaunchCheckRequest,
  ScreenshotCaptureJob,
  ScreenshotCaptureRequest,
} from "#node/index";

describe("@stackra/runway/node", () => {
  it("exports exactly its values, none of them also exported by .", () => {
    expect(Object.keys(node).sort()).toEqual([
      "AscAppleDeveloperDriver",
      "BRAND_STEP_SETTINGS",
      "BUNDLED_NATIVE_MODULES",
      "CLOUDFLARE_RESOURCES_FILE",
      "CloudflareApiDnsRecordsDriver",
      "CloudflareApiResourcesDriver",
      "CloudflareApiTunnelConfigsDriver",
      "CloudflareHyperdriveConfigsDriver",
      "CloudflareSecretsStoreDriver",
      "CloudflareWfpProviderDriver",
      "CloudflareWorkersForPlatformsDriver",
      "CloudflareWorkersProviderDriver",
      "ComposeProviderDriver",
      "DATA_ACTIONS",
      "DNS_ACTIONS",
      "DryRunEdgeKvDriver",
      "EDGE_PUBLISH_SETTINGS",
      "EasProviderDriver",
      "EdgeKvConfig",
      "EdgeKvOptions",
      "ElectronSmokeDriver",
      "EncoreCloudProviderDriver",
      "ExpoGraphqlProjectsDriver",
      "FirebaseManagementDriver",
      "FumadocsProviderDriver",
      "GoogleCloudDriver",
      "GooglePlayConsoleDriver",
      "IMAGE_SUPPLY_CHAIN_SETTINGS",
      "InfisicalVaultProvisionerDriver",
      "InfisicalVaultReaderDriver",
      "InfisicalVaultWriterDriver",
      "LAUNCH_CHECK_DEFAULTS",
      "LINE_CHECKOUT_SETTINGS",
      "LINKED_PURPOSE_STRINGS",
      "LocalEdgeKvDriver",
      "MOBILE_DEV_SETTINGS",
      "MOBILE_ONBOARD_SETTINGS",
      "MaestroSmokeDriver",
      "MemoryAppleDeveloperDriver",
      "MemoryCloudflareResourcesDriver",
      "MemoryComposeHostDriver",
      "MemoryDatabaseBackupsDriver",
      "MemoryDatabaseClusterDriver",
      "MemoryDatabaseProvisionerDriver",
      "MemoryDnsRecordsDriver",
      "MemoryExpoProjectsDriver",
      "MemoryFirebaseDriver",
      "MemoryGoogleCloudDriver",
      "MemoryHyperdriveConfigsDriver",
      "MemoryIdentityProviderAdminDriver",
      "MemoryPlayConsoleDriver",
      "MemorySecretsStoreDriver",
      "MemorySentryProjectsDriver",
      "MemoryServiceAccountsDriver",
      "MemoryTunnelConfigsDriver",
      "MemoryTunnelIngressDriver",
      "MemoryVaultProvisionerDriver",
      "MemoryVaultReaderDriver",
      "MemoryVaultWriterDriver",
      "MemoryWorkersForPlatformsDriver",
      "NeonPreviewDatabaseDriver",
      "PREVIEW_SERVE_SETTINGS",
      "PRODUCT_BUILD_SETTINGS",
      "PULL_REQUEST_PREVIEW_SETTINGS",
      "PgbackrestDatabaseBackupsDriver",
      "PigstyDatabaseClusterDriver",
      "PigstyDatabaseProvisionerDriver",
      "PlaywrightSmokeDriver",
      "PostgresDatabaseProvisionerDriver",
      "RUNWAY_COMMANDS",
      "ReportTunnelIngressDriver",
      "SCREENSHOT_CAPTURE_DEFAULTS",
      "SentryApiProjectsDriver",
      "SshComposeHostDriver",
      "StaticSiteProviderDriver",
      "WHITE_LABEL_DISTINCTNESS_DEFAULTS",
      "WranglerEdgeKvDriver",
      "WranglerWorkerSecretsDriver",
      "ZitadelIdentityProviderAdminDriver",
      "ZitadelServiceAccountsDriver",
      "applyIdentity",
      "buildProduct",
      "bundleSurfaces",
      "canaryVerdict",
      "capabilityConfig",
      "checkComposeSecrets",
      "checkOpsReview",
      "checkPurposeStrings",
      "checkShellCompatibility",
      "checkoutLine",
      "checkoutMember",
      "cloudflareAccountEnv",
      "cloudflareResourceEnvOf",
      "committedBrandOutputs",
      "composeBuild",
      "composeDown",
      "composeExport",
      "composeImageOf",
      "composeImagesOf",
      "composeRender",
      "composeRollbackImagesOf",
      "composeSmoke",
      "composeStackPlanOf",
      "composeStackPlansOf",
      "composeUp",
      "dataPortsOf",
      "definesFor",
      "deployCompose",
      "deployData",
      "deployProduct",
      "deployVault",
      "devServer",
      "dryRunCommand",
      "easJsonOf",
      "exportSourceOf",
      "exportWorkerBuilds",
      "fileDeployLock",
      "formatComposeImages",
      "launchCheckJob",
      "linkedNativeModules",
      "newDataPassword",
      "onboardMobile",
      "parseComposeImages",
      "platformRows",
      "prepareMobileDev",
      "previewServe",
      "promoteCanary",
      "proveGithubJob",
      "provisionCloudflareResources",
      "provisionServicePrincipals",
      "psqlConnector",
      "publishImage",
      "publishProduct",
      "publishShell",
      "pullRequestPreviewHost",
      "purposeStringsOf",
      "readBundles",
      "readCloudflareResourcePlan",
      "readComposeContext",
      "readDataDeclaration",
      "readMemberSecrets",
      "readRunway",
      "readRunways",
      "releaseOf",
      "renderShellPage",
      "rollbackCompose",
      "runBrandStep",
      "runData",
      "runDatabaseProvisionerConformance",
      "runDns",
      "runLaunchCheck",
      "runMobileJob",
      "runProgram",
      "runScreenshotCapture",
      "runtimeOnlyFieldsOf",
      "scramVerifier",
      "screenshotCaptureJob",
      "secretSyncPlan",
      "shellReleaseOf",
      "smokePreview",
      "startStoreMockApi",
      "startWhiteLabelJob",
      "syncSecrets",
      "toolVersionOf",
      "uploadBundle",
      "vaultPortsOf",
      "verifyImage",
      "whiteLabelVariantOf",
      "workspacePackages",
      "writeCloudflareResourceIds",
      "writeComposeSecrets",
      "writeDevFacts",
      "writeIdentityAudience",
      "writeServicePrincipalRows",
    ]);
    for (const name of Object.keys(node)) expect(Object.keys(core)).not.toContain(name);
  });

  it("types the template's Vite calls", () => {
    expectTypeOf(node.definesFor).parameters.toEqualTypeOf<[member: string, environment: string]>();
    expectTypeOf(node.definesFor).returns.toEqualTypeOf<Record<string, string>>();
    expectTypeOf(node.devServer).returns.toEqualTypeOf<DevServerOptions>();
    expectTypeOf(node.runMobileJob).parameters.toEqualTypeOf<[request: MobileJobRequest]>();
    expectTypeOf(node.runMobileJob).returns.toEqualTypeOf<Promise<MobileJobResult>>();
    expectTypeOf(node.runBrandStep).parameters.toEqualTypeOf<[request: BrandStepRequest]>();
    expectTypeOf(node.runBrandStep).returns.toEqualTypeOf<Promise<BrandStepRun[]>>();
    expectTypeOf(node.screenshotCaptureJob).parameters.toEqualTypeOf<
      [request: ScreenshotCaptureRequest]
    >();
    expectTypeOf(node.screenshotCaptureJob).returns.toEqualTypeOf<ScreenshotCaptureJob>();
    expectTypeOf(node.launchCheckJob).parameters.toEqualTypeOf<[request: LaunchCheckRequest]>();
    expectTypeOf(node.launchCheckJob).returns.toEqualTypeOf<LaunchCheckJob>();
    expectTypeOf(node.publishProduct).parameters.toEqualTypeOf<[request: ProductPublishRequest]>();
    expectTypeOf(node.publishProduct).returns.toEqualTypeOf<Promise<ProductPublishResult>>();
    expectTypeOf(node.promoteCanary).parameters.toEqualTypeOf<[request: CanaryPromotionRequest]>();
    expectTypeOf(node.promoteCanary).returns.toEqualTypeOf<Promise<CanaryVerdict>>();
  });
});
