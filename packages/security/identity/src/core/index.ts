/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `.` entry of @stackra/identity (the configuration with its shipped schema, the store
 *          drivers' configuration (`IdentityStoresConfig`, ADR 0541) with its shipped schema, the flows
 *          and statuses, the session service, the session drivers, the claims mappings (`sessionUserOf`, and `actorOf`
 *          for a call's actor, user or service), the claims action's answer and the check of its `ZITADEL-Signature`
 *          (`claimsActionResponse`, `verifyZitadelSignature`), the `ClientSession`,
 *          `OfflineSession` and memory `IdentityResolver` drivers, step-up, external sign-in, staff PINs, API keys and
 *          their verification by hash, automation and service principals and service tokens in memory, the configured
 *          service principals a receiving service accepts (`ConfigServicePrincipalsDriver` with
 *          `ServicePrincipalsConfig`), this service's own tokens from ZITADEL over Web Crypto
 *          (`ZitadelServiceTokensDriver`, the JWT profile, and `ClientCredentialsServiceTokensDriver`, its fallback) with
 *          `ServiceTokensConfig`, the identity provider admin drivers (ZITADEL, memory) with their configuration,
 *          the memory scope-to-organisation driver and the login policy checks (`loginPolicyRejectionOf`),
 *          guardians acting for minors, KYC and KYB verification, the built-in sign-in methods, app approval (number
 *          matching and QR, sign-in and step-up) with its memory driver and events, the login directory writer with its
 *          configuration and memory driver, the passkeys memory driver with the client halves of a passkey sign-in and
 *          registration (`signInWithPasskey`, `registerPasskey`), account deletion's memory driver and events, the
 *          store review sign-in (`StoreReviewSignInService`, its configuration, audit key and log events, STA-3694),
 *          the emailed sign-in code send limits (`CodeSendLimitsService`, its configuration and log events,
 *          STA-3683), the native sign-in handoff's memory code store and the console's sign-in methods
 *          (STA-3684, STA-3699), the native device attestation (`DeviceAttestationService`, its configuration, memory
 *          challenge store, proof header and payload, the Apple App Attest verifier with its configuration and memory
 *          key store, the Google Play Integrity verifier with its configuration, STA-3682), the sign-up gate's
 *          refusals and its `waitlist_entry.admitted` event (STA-3546), the failed BFF sign-in's reasons, retryable
 *          set, audit key, log event and counter (STA-3966), and the refusals) until `stackra gen` writes the
 *          entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. `SessionStore`, `SignInBrowser` and `SessionUser` are exported
 *           from `./contracts` only (ADR 0294 decision 15). The shipped schema is re-exported under its generated name
 *           (`IdentityConfig$`). The session-user schema and the PKCE helpers (random tokens, the code challenge, the
 *           JWT payload reader), the PIN hash, the CRC, the base-62 helpers and `approvalNumbers` stay internal.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision; ADR 0127 2026-10-24 note.
 */
export { CodeSendLimitsConfig } from "#config/code-send-limits.config";
export { IdentityConfig } from "#config/identity.config";
export { IdentityStoresConfig } from "#config/identity-stores.config";
export { IdpAdminConfig } from "#config/idp-admin.config";
export { LoginDirectoryConfig } from "#config/login-directory.config";
export { StoreReviewSignInConfig } from "#config/store-review-sign-in.config";
export { CODE_SEND_BRAKE } from "#core/constants/code-send-brake.constant";
export { CODE_SEND_LIMITED } from "#core/constants/code-send-limited.constant";
export { CODE_SEND_LIMITS_UNAVAILABLE } from "#core/constants/code-send-limits-unavailable.constant";
export { CODE_SEND_LIMITS_CONFIG_SCHEMA as CodeSendLimitsConfig$ } from "#core/constants/code-send-limits-config-schema.constant";
export { CONSOLE_SIGN_IN_METHODS } from "#core/constants/console-sign-in-methods.constant";
export { AppleAppAttestConfig } from "#config/apple-app-attest.config";
export { DeviceAttestationConfig } from "#config/device-attestation.config";
export { GooglePlayIntegrityConfig } from "#config/google-play-integrity.config";
export { APPLE_APP_ATTEST_CONFIG_SCHEMA as AppleAppAttestConfig$ } from "#core/constants/apple-app-attest-config-schema.constant";
export { DEVICE_ATTESTATION_CONFIG_SCHEMA as DeviceAttestationConfig$ } from "#core/constants/device-attestation-config-schema.constant";
export { DEVICE_PROOF_CHECKED } from "#core/constants/device-proof-checked.constant";
export { DEVICE_PROOF_HEADER } from "#core/constants/device-proof-header.constant";
export { GOOGLE_PLAY_INTEGRITY_CONFIG_SCHEMA as GooglePlayIntegrityConfig$ } from "#core/constants/google-play-integrity-config-schema.constant";
export { ServicePrincipalsConfig } from "#config/service-principals.config";
export { ServiceTokensConfig } from "#config/service-tokens.config";
export { IDENTITY_CLAIMS } from "#core/constants/identity-claims.constant";
export { IDENTITY_CONFIG_SCHEMA as IdentityConfig$ } from "#core/constants/identity-config-schema.constant";
export { IDENTITY_STORES_CONFIG_SCHEMA as IdentityStoresConfig$ } from "#core/constants/identity-stores-config-schema.constant";
export { IDP_ADMIN_CONFIG_SCHEMA as IdpAdminConfig$ } from "#core/constants/idp-admin-config-schema.constant";
export { LOGIN_DIRECTORY_CONFIG_SCHEMA as LoginDirectoryConfig$ } from "#core/constants/login-directory-config-schema.constant";
export { RETRYABLE_SIGN_IN_FAILURES } from "#core/constants/retryable-sign-in-failures.constant";
export { SIGN_IN_FAILED } from "#core/constants/sign-in-failed.constant";
export { SIGN_IN_FAILED_AUDIT_KEY } from "#core/constants/sign-in-failed-audit-key.constant";
export { SIGN_IN_FAILED_METRIC } from "#core/constants/sign-in-failed-metric.constant";
export { STORE_REVIEW_SIGN_IN_CONFIG_SCHEMA as StoreReviewSignInConfig$ } from "#core/constants/store-review-sign-in-config-schema.constant";
export { STORE_REVIEW_SIGN_IN_AUDIT_KEY } from "#core/constants/store-review-sign-in-audit-key.constant";
export { STORE_REVIEW_SIGN_IN_CODE_NOT_READY } from "#core/constants/store-review-sign-in-code-not-ready.constant";
export { STORE_REVIEW_SIGN_IN_REFUSED } from "#core/constants/store-review-sign-in-refused.constant";
export { SERVICE_PRINCIPALS_CONFIG_SCHEMA as ServicePrincipalsConfig$ } from "#core/constants/service-principals-config-schema.constant";
export { SERVICE_TOKENS_CONFIG_SCHEMA as ServiceTokensConfig$ } from "#core/constants/service-tokens-config-schema.constant";
export { AppleAppAttestVerifierDriver } from "#core/drivers/apple-app-attest-verifier.driver";
export { BffSessionStoreDriver } from "#core/drivers/bff-session-store.driver";
export { ClientCredentialsServiceTokensDriver } from "#core/drivers/client-credentials-service-tokens.driver";
export { ConfigServicePrincipalsDriver } from "#core/drivers/config-service-principals.driver";
export { GooglePlayIntegrityVerifierDriver } from "#core/drivers/google-play-integrity-verifier.driver";
export { MemoryAccountDeletionsDriver } from "#core/drivers/memory-account-deletions.driver";
export { MemoryApiKeyStoreDriver } from "#core/drivers/memory-api-key-store.driver";
export { MemoryAppAttestKeysDriver } from "#core/drivers/memory-app-attest-keys.driver";
export { MemoryAppApprovalChallengesDriver } from "#core/drivers/memory-app-approval-challenges.driver";
export { NoneAppApprovalChallengesDriver } from "#core/drivers/none-app-approval-challenges.driver";
export { MemoryAutomationPrincipalsDriver } from "#core/drivers/memory-automation-principals.driver";
export { MemoryDeviceChallengesDriver } from "#core/drivers/memory-device-challenges.driver";
export { MemoryGuardianshipDriver } from "#core/drivers/memory-guardianship.driver";
export { MemoryIdpAdminDriver } from "#core/drivers/memory-idp-admin.driver";
export { MemoryIdpOrganizationsDriver } from "#core/drivers/memory-idp-organizations.driver";
export { MemoryIdentityResolverDriver } from "#core/drivers/memory-identity-resolver.driver";
export { MemoryLoginDirectoryStoreDriver } from "#core/drivers/memory-login-directory-store.driver";
export { MemoryNativeSignInCodesDriver } from "#core/drivers/memory-native-sign-in-codes.driver";
export { MemoryPasskeysDriver } from "#core/drivers/memory-passkeys.driver";
export { MemorySessionStoreDriver } from "#core/drivers/memory-session-store.driver";
export { MemoryServicePrincipalsDriver } from "#core/drivers/memory-service-principals.driver";
export { MemoryServiceTokensDriver } from "#core/drivers/memory-service-tokens.driver";
export { MemoryStaffPinStoreDriver } from "#core/drivers/memory-staff-pin-store.driver";
export { MemoryVerificationDriver } from "#core/drivers/memory-verification.driver";
export { PkceSessionStoreDriver } from "#core/drivers/pkce-session-store.driver";
export { SessionClientSessionDriver } from "#core/drivers/session-client-session.driver";
export { SessionOfflineSessionDriver } from "#core/drivers/session-offline-session.driver";
export { StorageStaffPinStoreDriver } from "#core/drivers/storage-staff-pin-store.driver";
export { ZitadelIdpAdminDriver } from "#core/drivers/zitadel-idp-admin.driver";
export { ZitadelServiceTokensDriver } from "#core/drivers/zitadel-service-tokens.driver";
export { ApiKeyKind } from "#core/enums/api-key-kind.enum";
export { AuthFlow } from "#core/enums/auth-flow.enum";
export { SessionStatus } from "#core/enums/session-status.enum";
export { SignInFailureReason } from "#core/enums/sign-in-failure-reason.enum";
export { SignInMethod } from "#core/enums/sign-in-method.enum";
export { SocialProvider } from "#core/enums/social-provider.enum";
export { ApiKeyRejectedError } from "#core/errors/api-key-rejected.error";
export { AppApprovalRateLimitedError } from "#core/errors/app-approval-rate-limited.error";
export { AppApprovalRejectedError } from "#core/errors/app-approval-rejected.error";
export { DeviceAttestationRefusedError } from "#core/errors/device-attestation-refused.error";
export { GuardianshipMissingError } from "#core/errors/guardianship-missing.error";
export { IdpAdminUnavailableError } from "#core/errors/idp-admin-unavailable.error";
export { IdpUserExistsError } from "#core/errors/idp-user-exists.error";
export { LoginPolicyRejectedError } from "#core/errors/login-policy-rejected.error";
export { ServiceTokenRefusedError } from "#core/errors/service-token-refused.error";
export { ServiceTokenUnavailableError } from "#core/errors/service-token-unavailable.error";
export { SessionRevokedError } from "#core/errors/session-revoked.error";
export { SignInCancelledError } from "#core/errors/sign-in-cancelled.error";
export { StaffPinLockedError } from "#core/errors/staff-pin-locked.error";
export { StaffPinRejectedError } from "#core/errors/staff-pin-rejected.error";
export { StepUpRequiredError } from "#core/errors/step-up-required.error";
export { StoreReviewSignInRefusedError } from "#core/errors/store-review-sign-in-refused.error";
export { VerificationUnavailableError } from "#core/errors/verification-unavailable.error";
export { AccountDeletionCancelled } from "#core/events/account-deletion-cancelled.event";
export { AccountDeletionScheduled } from "#core/events/account-deletion-scheduled.event";
export { AccountDeletionStarted } from "#core/events/account-deletion-started.event";
export { AppApprovalApproved } from "#core/events/app-approval-approved.event";
export { AppApprovalDenied } from "#core/events/app-approval-denied.event";
export { AppApprovalRequested } from "#core/events/app-approval-requested.event";
export { actorOf } from "#core/functions/actor-of.function";
export { claimsActionResponse } from "#core/functions/claims-action-response.function";
export { deviceProofPayload } from "#core/functions/device-proof-payload.function";
export { loginPolicyRejectionOf } from "#core/functions/login-policy-rejection-of.function";
export { verifyZitadelSignature } from "#core/functions/verify-zitadel-signature.function";
export { assuranceOf } from "#core/functions/assurance-of.function";
export { checkPublishableKey } from "#core/functions/check-publishable-key.function";
export { hashApiKey } from "#core/functions/hash-api-key.function";
export { externalSignIn } from "#core/functions/external-sign-in.function";
export { isOriginAllowed } from "#core/functions/is-origin-allowed.function";
export { mintApiKey } from "#core/functions/mint-api-key.function";
export { parseApiKey } from "#core/functions/parse-api-key.function";
export { registerPasskey } from "#core/functions/register-passkey.function";
export { requireAssurance } from "#core/functions/require-assurance.function";
export { sessionUserOf } from "#core/functions/session-user-of.function";
export { signInMethodsOf } from "#core/functions/sign-in-methods-of.function";
export { signInProvidersOf } from "#core/functions/sign-in-providers-of.function";
export { signInWithPasskey } from "#core/functions/sign-in-with-passkey.function";
export { stepUpSignIn } from "#core/functions/step-up-sign-in.function";
export { CodeSendLimitsOptions } from "#core/schemas/code-send-limits-options.schema";
export { AppleAppAttestOptions } from "#core/schemas/apple-app-attest-options.schema";
export { DeviceAttestationOptions } from "#core/schemas/device-attestation-options.schema";
export { GooglePlayIntegrityOptions } from "#core/schemas/google-play-integrity-options.schema";
export { IdentityOptions } from "#core/schemas/identity-options.schema";
export { IdentityStoresOptions } from "#core/schemas/identity-stores-options.schema";
export { IdpAdminOptions } from "#core/schemas/idp-admin-options.schema";
export { LoginDirectoryOptions } from "#core/schemas/login-directory-options.schema";
export { StoreReviewSignInOptions } from "#core/schemas/store-review-sign-in-options.schema";
export { ServicePrincipalsOptions } from "#core/schemas/service-principals-options.schema";
export { ServiceTokensOptions } from "#core/schemas/service-tokens-options.schema";
export { ApiKeyVerifierService } from "#core/services/api-key-verifier.service";
export { AppApprovalService } from "#core/services/app-approval.service";
export { CodeSendLimitsService } from "#core/services/code-send-limits.service";
export { DeviceAttestationService } from "#core/services/device-attestation.service";
export { GuardianActingService } from "#core/services/guardian-acting.service";
export { LoginDirectoryWriterService } from "#core/services/login-directory-writer.service";
export { SessionService } from "#core/services/session.service";
export { StaffPinService } from "#core/services/staff-pin.service";
export { StoreReviewSignInService } from "#core/services/store-review-sign-in.service";
export { VerificationService } from "#core/services/verification.service";
export type { ActForOptions } from "#core/types/act-for-options.type";
export type { AppApprovalGrant } from "#core/types/app-approval-grant.type";
export type { AppApprovalProgress } from "#core/types/app-approval-progress.type";
export type { AppApprovalPrompt } from "#core/types/app-approval-prompt.type";
export type { AppApprovalRequest } from "#core/types/app-approval-request.type";
export type { AppApprovalTicket } from "#core/types/app-approval-ticket.type";
export type { AppApprover } from "#core/types/app-approver.type";
export type { CodeSendRequest } from "#core/types/code-send-request.type";
export type { ConfiguredServicePrincipal } from "#core/types/configured-service-principal.type";
export type { Assurance } from "#core/types/assurance.type";
export type { DelegatedPrincipal } from "#core/types/delegated-principal.type";
export type { ManagerOverride } from "#core/types/manager-override.type";
export type { ParsedApiKey } from "#core/types/parsed-api-key.type";
export type { SessionState } from "#core/types/session-state.type";
export type { StackraClaims } from "#core/types/stackra-claims.type";
export type { StackraMembership } from "#core/types/stackra-membership.type";
export type { StaffSwitch } from "#core/types/staff-switch.type";
export type { VerifiedApiKey } from "#core/types/verified-api-key.type";
export { SignupClosedError } from "#core/errors/signup-closed.error";
export { WaitlistClosedError } from "#core/errors/waitlist-closed.error";
export { WaitlistEntryAdmitted } from "#core/events/waitlist-entry-admitted.event";
