/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./node` entry of @stackra/identity (the operator bootstrap action with its
 *          permission and schemas, the passkey actions a BFF serves with their
 *          permissions and schemas, the account deletion actions, query, job, permissions and schemas with its
 *          Postgres store and migration, the Postgres stores of API keys, service principals and automation
 *          principals with their migrations (ADR 0541), the session list and sign-out-everywhere actions with their permissions
 *          and schemas, the tenant login policy read and set (MFA enforcement) with their permissions and schemas, the listener that ends an erased subject's provider sessions, and the BFF's login, callback,
 *          session and logout routes (`BffService`) with their configuration and hook types, the native sign-in handoff
 *          (`NativeBffService`, STA-3684), the email-code-only console BFF (`ConsoleBffService`, STA-3699), the receiver of ZITADEL's auth
 *          events into the audit chain (`ZitadelAuthEventsService`), and this service's own tokens from its ZITADEL
 *          service account (`ZitadelServiceTokensDriver`) with their configuration, re-exported from the root entry
 *          where they now live (STA-3567) so existing `./node` imports keep working, and the sign-up gate (STA-3546):
 *          the `IdentitySettings` group with its `signup` section, the `WaitlistEntry` model with its migration,
 *          entities, permissions, service and admin page (`WaitlistEntryResource`), the join, admit and invite actions
 *          with their schemas, and `SignupGateService`, until `stackra gen` writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. Imports `contracts` and `core`, never `testing`.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision.
 */
export { BffConfig } from "#config/bff.config";
export { BFF_CONFIG_SCHEMA as BffConfig$ } from "#core/constants/bff-config-schema.constant";
export { BffOptions } from "#core/schemas/bff-options.schema";
export { ServiceTokensConfig } from "#config/service-tokens.config";
export { SERVICE_TOKENS_CONFIG_SCHEMA as ServiceTokensConfig$ } from "#core/constants/service-tokens-config-schema.constant";
export { ServiceTokensOptions } from "#core/schemas/service-tokens-options.schema";
export { AccountDeletionPermissions } from "#node/access/account-deletion.permissions";
export { LoginPolicyPermissions } from "#node/access/login-policy.permissions";
export { OperatorPermissions } from "#node/access/operator.permissions";
export { PasskeyPermissions } from "#node/access/passkey.permissions";
export { SessionPermissions } from "#node/access/session.permissions";
export { BootstrapOperatorAction } from "#node/actions/bootstrap-operator.action";
export { CancelAccountDeletionAction } from "#node/actions/cancel-account-deletion.action";
export { DeleteMyAccountAction } from "#node/actions/delete-my-account.action";
export { EraseDueAccountsAction } from "#node/actions/erase-due-accounts.action";
export { ChallengePasskeyAction } from "#node/actions/challenge-passkey.action";
export { ConfirmPasskeyAction } from "#node/actions/confirm-passkey.action";
export { EndAllMySessionsAction } from "#node/actions/end-all-my-sessions.action";
export { EndMySessionAction } from "#node/actions/end-my-session.action";
export { EndUserSessionsAction } from "#node/actions/end-user-sessions.action";
export { RegisterPasskeyAction } from "#node/actions/register-passkey.action";
export { SetLoginPolicyAction } from "#node/actions/set-login-policy.action";
export { VerifyPasskeyAction } from "#node/actions/verify-passkey.action";
export { CreateAccountDeletionsMigration } from "#node/database/migrations/0001-create-account-deletions.migration";
export { CreateApiKeysMigration } from "#node/database/migrations/0003-create-api-keys.migration";
export { CreateServicePrincipalsMigration } from "#node/database/migrations/0004-create-service-principals.migration";
export { CreateAutomationPrincipalsMigration } from "#node/database/migrations/0005-create-automation-principals.migration";
export { IdentityStepUpCheckDriver } from "#node/drivers/identity-step-up-check.driver";
export { PostgresAccountDeletionsDriver } from "#node/drivers/postgres-account-deletions.driver";
export { PostgresApiKeyStoreDriver } from "#node/drivers/postgres-api-key-store.driver";
export { PostgresAutomationPrincipalsDriver } from "#node/drivers/postgres-automation-principals.driver";
export { PostgresServicePrincipalsDriver } from "#node/drivers/postgres-service-principals.driver";
export { ServiceApiKeyStoreDriver } from "#node/drivers/service-api-key-store.driver";
export { ZitadelServiceTokensDriver } from "#core/drivers/zitadel-service-tokens.driver";
export { EndErasedSubjectSessionsListener } from "#node/listeners/end-erased-subject-sessions.listener";
export { BffService } from "#node/services/bff.service";
export { ConsoleBffService } from "#node/services/console-bff.service";
export { NativeBffService } from "#node/services/native-bff.service";
export { ZitadelAuthEventsService } from "#node/services/zitadel-auth-events.service";
export { ListMySessionsQuery } from "#node/queries/list-my-sessions.query";
export { ShowAccountDeletionQuery } from "#node/queries/show-account-deletion.query";
export { ShowLoginPolicyQuery } from "#node/queries/show-login-policy.query";
export { LoginPolicyOutput } from "#node/schemas/login-policy-output.schema";
export { SetLoginPolicyInput } from "#node/schemas/set-login-policy-input.schema";
export { ShowLoginPolicyInput } from "#node/schemas/show-login-policy-input.schema";
export { BootstrapOperatorInput } from "#node/schemas/bootstrap-operator-input.schema";
export { BootstrapOperatorOutput } from "#node/schemas/bootstrap-operator-output.schema";
export { AccountDeletionInput } from "#node/schemas/account-deletion-input.schema";
export { AccountDeletionOutput } from "#node/schemas/account-deletion-output.schema";
export { EraseDueAccountsOutput } from "#node/schemas/erase-due-accounts-output.schema";
export { ChallengePasskeyInput } from "#node/schemas/challenge-passkey-input.schema";
export { ChallengePasskeyOutput } from "#node/schemas/challenge-passkey-output.schema";
export { ConfirmPasskeyInput } from "#node/schemas/confirm-passkey-input.schema";
export { ConfirmPasskeyOutput } from "#node/schemas/confirm-passkey-output.schema";
export { RegisterPasskeyInput } from "#node/schemas/register-passkey-input.schema";
export { RegisterPasskeyOutput } from "#node/schemas/register-passkey-output.schema";
export { EndMySessionInput } from "#node/schemas/end-my-session-input.schema";
export { EndUserSessionsInput } from "#node/schemas/end-user-sessions-input.schema";
export { EndedSessionsOutput } from "#node/schemas/ended-sessions-output.schema";
export { SessionLine } from "#node/schemas/session-line.schema";
export { SessionsInput } from "#node/schemas/sessions-input.schema";
export { SessionsOutput } from "#node/schemas/sessions-output.schema";
export { VerifyPasskeyInput } from "#node/schemas/verify-passkey-input.schema";
export { VerifyPasskeyOutput } from "#node/schemas/verify-passkey-output.schema";
export type { BffFlow } from "#node/types/bff-flow.type";
export type { BffLoginAdmission } from "#node/types/bff-login-admission.type";
export type { BffSession } from "#node/types/bff-session.type";
export { WaitlistEntryPermissions } from "#node/access/waitlist-entry.permissions";
export { AdmitWaitlistEntryAction } from "#node/actions/admit-waitlist-entry.action";
export { InviteToSignupAction } from "#node/actions/invite-to-signup.action";
export { JoinWaitlistAction } from "#node/actions/join-waitlist.action";
export { CreateWaitlistEntriesMigration } from "#node/database/migrations/0002-create-waitlist-entries.migration";
export { IdentitySettings } from "#node/identity.settings";
export { WaitlistEntry } from "#node/models/waitlist-entry.model";
export { WaitlistEntryResource } from "#node/resources/waitlist-entry/waitlist-entry.resource";
export { AdmitWaitlistEntryInput } from "#node/schemas/admit-waitlist-entry-input.schema";
export { InviteToSignupInput } from "#node/schemas/invite-to-signup-input.schema";
export { JoinWaitlistInput } from "#node/schemas/join-waitlist-input.schema";
export { JoinWaitlistOutput } from "#node/schemas/join-waitlist-output.schema";
export { SignupSettings } from "#node/schemas/signup-settings.schema";
export { WaitlistEntryOutput } from "#node/schemas/waitlist-entry-output.schema";
export { SignupGateService } from "#node/services/signup-gate.service";
export { WaitlistService } from "#node/services/waitlist.service";
export { IDENTITY_ENTITIES } from "#node/entities.gen";
