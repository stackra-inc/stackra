/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `.` entry of @stackra/integrations, which has several public files, until `stackra gen`
 *          writes the entry barrels (STA-339). No vendor Integration is here: Chatwoot moved to the OS integrations
 *          service with the other connectors (R3-8, STA-1281). The voice folder adds `SpeechService`, `VoicePack`,
 *          `VoiceMeter`, `DeviceOnlySpeechPolicyDriver`, the region-map and memory audio drivers, `VOICE_METERS` and
 *          the consent and handover steps. The
 *          accounting folder adds `mapJournal`, `postMappedJournal` and `UnmappedAccountError` (STA-794); the ads folder
 *          adds `matchKeysOf`, the hashed match keys of a person for an ad platform (STA-793), and the conversion
 *          bridge (`ConversionBridge`, `conversionOf`, the `Conversion` type; stackra-412). The edi
 *          folder adds the X12 and EDIFACT envelope (`readInterchange`, `writeInterchange`), the 997 and CONTRL
 *          `functionalAcknowledgement`, `MailboxEdiConnector`, `MemoryEdiMailboxDriver`, `EDI_MESSAGE_CODES` and
 *          `MalformedEdiError` (stackra-46).
 * Boundary: names each re-export and declares nothing. The provider-category, catalogue and managed-provisioning
 *           template seeds are exported for the registry and the seeders. The managed client's internals (`managedClient`, the placeholder
 *           lookup, the JWT signer) and the registries stay internal; `requestToken` is public for a store host's code
 *           exchange and refresh, and `connectionsOf` is the public read of the connection registry by capability
 *           (ADR 0447). The `ConnectionContext` port is
 *           exported from `./contracts` only (ADR 0294 decision 15). `PassBase` is exported as a type so a consumer's
 *           `extends Pass({ key })` class has a nameable base in its declaration emit (TS2883, STA-1220).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision.
 */
export { mapJournal } from "#core/accounting/map-journal.function";
export { postMappedJournal } from "#core/accounting/post-mapped-journal.function";
export { UnmappedAccountError } from "#core/accounting/unmapped-account.error";
export { ConversionBridge } from "#core/ads/conversion-bridge.service";
export { conversionOf } from "#core/ads/conversion-of.function";
export type { Conversion } from "#core/ads/conversion.type";
export { matchKeysOf } from "#core/ads/match-keys-of.function";
export { Connection } from "#core/bases/connection.base";
export { EDI_MESSAGE_CODES } from "#core/edi/edi-message-codes.constant";
export { functionalAcknowledgement } from "#core/edi/functional-acknowledgement.function";
export { MailboxEdiConnector } from "#core/edi/mailbox-edi.connector";
export type { MailboxEdiOptions } from "#core/edi/mailbox-edi-options.type";
export { MalformedEdiError } from "#core/edi/malformed-edi.error";
export { MemoryEdiMailboxDriver } from "#core/edi/memory-edi-mailbox.driver";
export { readInterchange } from "#core/edi/read-interchange.function";
export { writeInterchange } from "#core/edi/write-interchange.function";
export { Integration } from "#core/bases/integration.base";
export { Pass } from "#core/bases/pass.base";
export type { PassBase } from "#core/bases/pass-base.base";
export { MANAGED_PROVISIONING_TEMPLATES } from "#core/constants/managed-provisioning-templates.constant";
export { PROVIDER_CATALOGUE_SEEDS } from "#core/constants/provider-catalogue-seeds.constant";
export { PROVIDER_CATEGORY_SEEDS } from "#core/constants/provider-category-seeds.constant";
export { ClientConnectionHostDriver } from "#core/drivers/client-connection-host.driver";
export { HostedConnectionStoreDriver } from "#core/drivers/hosted-connection-store.driver";
export { LocalConnectionStoreDriver } from "#core/drivers/local-connection-store.driver";
export { MarketPackProviderDefaultsDriver } from "#core/drivers/market-pack-provider-defaults.driver";
export { MemoryConnectionStoreDriver } from "#core/drivers/memory-connection-store.driver";
export { MemoryManagedProvisioningDriver } from "#core/drivers/memory-managed-provisioning.driver";
export { RequestConnectionContextDriver } from "#core/drivers/request-connection-context.driver";
export { AuthType } from "#core/enums/auth-type.enum";
export { ConnectionLevel } from "#core/enums/connection-level.enum";
export { ConnectorKind } from "#core/enums/connector-kind.enum";
export { IntegrationCategory } from "#core/enums/integration-category.enum";
export { IntegrationRole } from "#core/enums/integration-role.enum";
export { RateLimitScope } from "#core/enums/rate-limit-scope.enum";
export { ConnectionAmbiguousError } from "#core/errors/connection-ambiguous.error";
export { ConnectionCheckFailedError } from "#core/errors/connection-check-failed.error";
export { InvalidSignatureError } from "#core/errors/invalid-signature.error";
export { WebhookEventIdMissingError } from "#core/errors/webhook-event-id-missing.error";
export { CloudSpeechRefusedError } from "#core/errors/cloud-speech-refused.error";
export { NoProviderError } from "#core/errors/no-provider.error";
export { ProviderRefusedError } from "#core/errors/provider-refused.error";
export { ProviderUnavailableError } from "#core/errors/provider-unavailable.error";
export { UnbalancedJournalError } from "#core/errors/unbalanced-journal.error";
export { assertBalanced } from "#core/functions/assert-balanced.function";
export { assertPayInputs } from "#core/functions/assert-pay-inputs.function";
export { connectionsOf } from "#core/functions/connections-of.function";
export { credentialRef } from "#core/functions/credential-ref.function";
export { postJournal } from "#core/functions/post-journal.function";
export { recordingPlan } from "#core/functions/recording-plan.function";
export { registerConnections } from "#core/functions/register-connections.function";
export { requestToken } from "#core/functions/request-token.function";
export { resolvePlaceholders } from "#core/functions/resolve-placeholders.function";
export { ConnectionHost } from "#core/ports/connection-host.port";
export { ConnectionStore } from "#core/ports/connection-store.port";
export { ProviderPackSource } from "#core/ports/provider-pack-source.port";
export { ConnectorGateway } from "#core/services/connector-gateway.service";
export { IntegrationRuntime } from "#core/services/integration-runtime.service";
export { ProviderResolver } from "#core/services/provider-resolver.service";
export { ConnectedAccount } from "#core/values/connected-account.value";
export type { AuthOptions } from "#core/types/auth-options.type";
export type { ConnectInput } from "#core/types/connect-input.type";
export type { ConnectionClass } from "#core/types/connection-class.type";
export type { ConnectionFields } from "#core/types/connection-fields.type";
export type { ConnectionHostCalls } from "#core/types/connection-host-calls.type";
export type { ConnectionRecord } from "#core/types/connection-record.type";
export type { ConnectionRegistration } from "#core/types/connection-registration.type";
export type { ConnectionSubscription } from "#core/types/connection-subscription.type";
export type { ConnectionWebhooks } from "#core/types/connection-webhooks.type";
export type { ConnectorQuery } from "#core/types/connector-query.type";
export type { HealthCheck } from "#core/types/health-check.type";
export type { IntegrationApi } from "#core/types/integration-api.type";
export type { IntegrationClass } from "#core/types/integration-class.type";
export type { IntegrationListing } from "#core/types/integration-listing.type";
export type { IntegrationOptions } from "#core/types/integration-options.type";
export type { IntegrationWebhooks } from "#core/types/integration-webhooks.type";
export type { OAuthTokens } from "#core/types/oauth-tokens.type";
export type { PassContent } from "#core/types/pass-content.type";
export type { PassOptions } from "#core/types/pass-options.type";
export type { ProviderCandidate } from "#core/types/provider-candidate.type";
export type { ProviderDrivers } from "#core/types/provider-drivers.type";
export type { RateLimit } from "#core/types/rate-limit.type";
export type { RawBody } from "#core/types/raw-body.type";
export type { RawRequest } from "#core/types/raw-request.type";
export type { RawResponse } from "#core/types/raw-response.type";
export type { RequestOptions } from "#core/types/request-options.type";
export type { TokenRequest } from "#core/types/token-request.type";
export type { WebhookSchemeRecipe } from "#core/types/webhook-scheme-recipe.type";
export type { WebhookEventIdPart } from "#core/types/webhook-event-id-part.type";
export type { WebhookSignature } from "#core/types/webhook-signature.type";
export { audioSeconds } from "#core/voice/audio-seconds.function";
export { consentSteps } from "#core/voice/consent-steps.function";
export { DeviceOnlySpeechPolicyDriver } from "#core/voice/device-only-speech-policy.driver";
export { handoverSteps } from "#core/voice/handover-steps.function";
export { MemoryAudioDeviceDriver } from "#core/voice/memory-audio-device.driver";
export { RegionMapProviderDefaultsDriver } from "#core/voice/region-map-provider-defaults.driver";
export { SpeechService } from "#core/voice/speech.service";
export { assertSpeechGrant } from "#core/voice/assert-speech-grant.function";
export { checkSpeechFormat } from "#core/voice/check-speech-format.function";
export { VOICE_METERS } from "#core/voice/voice-meters.constant";
export { VoiceMeter } from "#core/voice/voice-meter.service";
export { VoicePack } from "#core/voice/voice-pack.service";
export type { SpeechFacts } from "#core/voice/speech-facts.type";
export type { SpeechSession } from "#core/voice/speech-session.type";
export type { VoiceUsage } from "#core/voice/voice-usage.type";
