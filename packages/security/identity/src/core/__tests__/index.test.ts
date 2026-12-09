/**
 * Stackra file contract:
 * Purpose: the consumer contract of the `.` entry: every value the template imports from `@stackra/identity`
 *          (`AuthFlow`, `IdentityConfig`, `IdentityConfig$`, `SessionStatus`, `SignInCancelledError`) is exported,
 *          with the session service, the drivers, the claims mapping and the other refusal; the ports and the internals
 *          are not; and the shipped schema extends as the template's generated mobile schema does.
 * Boundary: test only; imports the stand-in barrel through its `#core` alias.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0294 (decision 15).
 */
import { describe, expect, expectTypeOf, it } from "@stackra/testing";

import * as identity from "#core/index";
import type { SessionState } from "#core/index";

describe("@stackra/identity", () => {
  it("exports exactly its values", () => {
    expect(Object.keys(identity).sort()).toEqual([
      "AccountDeletionCancelled",
      "AccountDeletionScheduled",
      "AccountDeletionStarted",
      "ApiKeyKind",
      "ApiKeyRejectedError",
      "ApiKeyVerifierService",
      "AppApprovalApproved",
      "AppApprovalDenied",
      "AppApprovalRateLimitedError",
      "AppApprovalRejectedError",
      "AppApprovalRequested",
      "AppApprovalService",
      "AppleAppAttestConfig",
      "AppleAppAttestConfig$",
      "AppleAppAttestOptions",
      "AppleAppAttestVerifierDriver",
      "AuthFlow",
      "BffSessionStoreDriver",
      "CODE_SEND_BRAKE",
      "CODE_SEND_LIMITED",
      "CODE_SEND_LIMITS_UNAVAILABLE",
      "CONSOLE_SIGN_IN_METHODS",
      "ClientCredentialsServiceTokensDriver",
      "CodeSendLimitsConfig",
      "CodeSendLimitsConfig$",
      "CodeSendLimitsOptions",
      "CodeSendLimitsService",
      "ConfigServicePrincipalsDriver",
      "DEVICE_PROOF_CHECKED",
      "DEVICE_PROOF_HEADER",
      "DeviceAttestationConfig",
      "DeviceAttestationConfig$",
      "DeviceAttestationOptions",
      "DeviceAttestationRefusedError",
      "DeviceAttestationService",
      "GooglePlayIntegrityConfig",
      "GooglePlayIntegrityConfig$",
      "GooglePlayIntegrityOptions",
      "GooglePlayIntegrityVerifierDriver",
      "GuardianActingService",
      "GuardianshipMissingError",
      "IDENTITY_CLAIMS",
      "IdentityConfig",
      "IdentityConfig$",
      "IdentityOptions",
      "IdentityStoresConfig",
      "IdentityStoresConfig$",
      "IdentityStoresOptions",
      "IdpAdminConfig",
      "IdpAdminConfig$",
      "IdpAdminOptions",
      "IdpAdminUnavailableError",
      "IdpUserExistsError",
      "LoginDirectoryConfig",
      "LoginDirectoryConfig$",
      "LoginDirectoryOptions",
      "LoginDirectoryWriterService",
      "LoginPolicyRejectedError",
      "MemoryAccountDeletionsDriver",
      "MemoryApiKeyStoreDriver",
      "MemoryAppApprovalChallengesDriver",
      "MemoryAppAttestKeysDriver",
      "MemoryAutomationPrincipalsDriver",
      "MemoryDeviceChallengesDriver",
      "MemoryGuardianshipDriver",
      "MemoryIdentityResolverDriver",
      "MemoryIdpAdminDriver",
      "MemoryIdpOrganizationsDriver",
      "MemoryLoginDirectoryStoreDriver",
      "MemoryNativeSignInCodesDriver",
      "MemoryPasskeysDriver",
      "MemoryServicePrincipalsDriver",
      "MemoryServiceTokensDriver",
      "MemorySessionStoreDriver",
      "MemoryStaffPinStoreDriver",
      "MemoryVerificationDriver",
      "NoneAppApprovalChallengesDriver",
      "PkceSessionStoreDriver",
      "RETRYABLE_SIGN_IN_FAILURES",
      "SIGN_IN_FAILED",
      "SIGN_IN_FAILED_AUDIT_KEY",
      "SIGN_IN_FAILED_METRIC",
      "STORE_REVIEW_SIGN_IN_AUDIT_KEY",
      "STORE_REVIEW_SIGN_IN_CODE_NOT_READY",
      "STORE_REVIEW_SIGN_IN_REFUSED",
      "ServicePrincipalsConfig",
      "ServicePrincipalsConfig$",
      "ServicePrincipalsOptions",
      "ServiceTokenRefusedError",
      "ServiceTokenUnavailableError",
      "ServiceTokensConfig",
      "ServiceTokensConfig$",
      "ServiceTokensOptions",
      "SessionClientSessionDriver",
      "SessionOfflineSessionDriver",
      "SessionRevokedError",
      "SessionService",
      "SessionStatus",
      "SignInCancelledError",
      "SignInFailureReason",
      "SignInMethod",
      "SignupClosedError",
      "SocialProvider",
      "StaffPinLockedError",
      "StaffPinRejectedError",
      "StaffPinService",
      "StepUpRequiredError",
      "StorageStaffPinStoreDriver",
      "StoreReviewSignInConfig",
      "StoreReviewSignInConfig$",
      "StoreReviewSignInOptions",
      "StoreReviewSignInRefusedError",
      "StoreReviewSignInService",
      "VerificationService",
      "VerificationUnavailableError",
      "WaitlistClosedError",
      "WaitlistEntryAdmitted",
      "ZitadelIdpAdminDriver",
      "ZitadelServiceTokensDriver",
      "actorOf",
      "assuranceOf",
      "checkPublishableKey",
      "claimsActionResponse",
      "deviceProofPayload",
      "externalSignIn",
      "hashApiKey",
      "isOriginAllowed",
      "loginPolicyRejectionOf",
      "mintApiKey",
      "parseApiKey",
      "registerPasskey",
      "requireAssurance",
      "sessionUserOf",
      "signInMethodsOf",
      "signInProvidersOf",
      "signInWithPasskey",
      "stepUpSignIn",
      "verifyZitadelSignature",
    ]);
  });

  it("keeps the ports and the internals out of the entry", () => {
    for (const name of [
      "SessionStore",
      "SignInBrowser",
      "Passkeys",
      "IDENTITY_CONFIG_SCHEMA",
      "SESSION_USER_SCHEMA",
      "randomToken",
      "codeChallengeOf",
      "approvalNumbers",
      "jwtClaimsOf",
      "base64UrlOf",
      "hashStaffPin",
      "crc32",
      "base62Of",
      "sameText",
      "signInParams",
    ]) {
      expect(name in identity).toBe(false);
    }
  });

  it("ships a schema a member's generated override extends, as the template's mobile sample does", () => {
    const base = identity.IdentityConfig$;
    // `safeExtend`, as gen writes the override: the schema refines its object (`refuseDevOnly`, ADR 0541 amendment
    // of 2026-12-09), and zod refuses `extend` over a refined object's keys.
    const extended = base.safeExtend({
      nativeRedirectPath: base.shape.nativeRedirectPath.unwrap().default("auth/callback"),
      scopes: base.shape.scopes
        .unwrap()
        .default(() => ["openid", "profile", "email", "offline_access"]),
      idleMinutes: base.shape.idleMinutes.unwrap().default(30),
      refreshOnForeground: base.shape.refreshOnForeground.unwrap().default(true),
    });
    expect(extended.parse({}).idleMinutes).toBe(30);
  });

  it("types the session state as a union on status", () => {
    expectTypeOf<Extract<SessionState, { status: "signed_in" }>["user"]>().not.toBeNull();
    // every status but signed_in shares one member, so `Extract` on one of them alone finds nothing
    expectTypeOf<Exclude<SessionState, { status: "signed_in" }>["user"]>().toBeNull();
  });
});
