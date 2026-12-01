/**
 * Stackra file contract:
 * Purpose: the consumer contract of the `.` entry: every value the template imports from `@stackra/contracts` (with
 *          the Port, Enum, define* and MigrationRunner moves of the 2026-10-24 decisions) is exported, nothing else
 *          is, and every type it imports resolves.
 * Boundary: test only; imports the stand-in barrel through its `#core` alias and the runner through @stackra/testing.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0127 2026-10-24 note.
 */
import { describe, expect, it } from "@stackra/testing";

import * as contracts from "#core/index";
import type {
  Actor,
  AppDefinition,
  AwsKmsApi,
  AwsKmsKeyProviderOptions,
  AwsKmsSignerOptions,
  Branded,
  CatalogueRow,
  DataKey,
  Email,
  EncoreNames,
  EncoreResource,
  GeoPoint,
  HealthReport,
  Json,
  LocalizedText,
  PackageDefinition,
  PublicId,
  RateLimitCaps,
  RetryPolicy,
  ScopeRef,
  ServiceDefinition,
  Signature,
  SignerPublicKey,
  StackraManifest,
  TraceAttributes,
  TraceCarrier,
  TraceSpan,
  Url,
  VerifiedPrincipal,
  WorkerDefinition,
  WrappedDataKey,
} from "#core/index";

/** Every type the entry exports; this alias fails to compile if one stops resolving. */
type EntryTypes = [
  Actor,
  AppDefinition,
  AwsKmsApi,
  AwsKmsKeyProviderOptions,
  AwsKmsSignerOptions,
  Branded<string, "x">,
  CatalogueRow,
  DataKey,
  Email,
  EncoreNames,
  EncoreResource,
  GeoPoint,
  HealthReport,
  Json,
  LocalizedText,
  PackageDefinition,
  PublicId<"usr">,
  RateLimitCaps,
  RetryPolicy,
  ScopeRef,
  ServiceDefinition,
  Signature,
  SignerPublicKey,
  StackraManifest,
  TraceAttributes,
  TraceCarrier,
  TraceSpan,
  Url,
  VerifiedPrincipal,
  WorkerDefinition,
  WrappedDataKey,
];

describe("@stackra/contracts", () => {
  it("exports exactly the runtime vocabulary", () => {
    expect(Object.keys(contracts).sort()).toEqual([
      "AUDIT_HOT_RETENTION",
      "ActorKind",
      "AesGcmFieldCipherDriver",
      "ApiArea",
      "ApprovalSettingsSource",
      "AssuranceLevel",
      "AwsKmsKeyProviderDriver",
      "AwsKmsSignerDriver",
      "Backoff",
      "Clock",
      "DataClassification",
      "Duration",
      "Enum",
      "FieldCipher",
      "HealthIndicator",
      "HealthStatus",
      "HttpMethod",
      "IdempotencyRetentionSource",
      "IdentityResolver",
      "Jitter",
      "KeyProvider",
      "Logger",
      "MemoryKeyProviderDriver",
      "MemorySignerDriver",
      "MeterKind",
      "Metrics",
      "MigrationRunner",
      "NoopMetricsDriver",
      "NoopTracerDriver",
      "Permission",
      "Port",
      "PrincipalDirectory",
      "RateLimitCapSource",
      "Realm",
      "RetryOn",
      "Risk",
      "Rounding",
      "Signer",
      "SortDirection",
      "SubjectKeyProviderDriver",
      "Target",
      "Tone",
      "Tracer",
      "VersionSupportSource",
      "actingScopeId",
      "actorChainOverlaps",
      "actorsSharePerson",
      "backoffDelay",
      "brand",
      "capabilityGuard",
      "claimedScopeIds",
      "defineApp",
      "definePackage",
      "defineService",
      "defineWorker",
      "isPublicId",
      "kmsKeyContext",
      "mintPublicId",
      "verifySignature",
      "wrapScopeKey",
    ]);
  });

  it("exports every type the template imports", () => {
    const types: EntryTypes | undefined = undefined;
    expect(types).toBeUndefined();
  });
});
