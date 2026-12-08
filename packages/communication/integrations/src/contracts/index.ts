/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./contracts` entry of @stackra/integrations, the leaf entry with the `CmsSigner`,
 *          `ConnectionContext`, `ProviderDefaults`, `MarketContext` and `ManagedProvisioning` ports, the managed-or-BYO
 *          words and records, and the interfaces a provider's Connection implements (accounting, the commerce
 *          connectors, the EDI, fraud-scoring, document-store and MCP-server connectors, telephony, the store accounts), and the
 *          voice folder (`Speech`, the `AudioDevice` and `RegionMapSource` ports, `AudioEncoding` and the stream types),
 *          and the accounting folder (`AccountMap`, `AccountMapped`: the account mapping a Connection holds), and the
 *          ads folder (`AdPlatformConnector`, `ConversionEvent`, `MatchKeys`, `AdBatchResult`: conversions API and
 *          audience sync, STA-793), and the edi folder (the `EdiMailbox` transport port, `EdiSyntax` and the
 *          interchange types, stackra-46), and the devtools folder (`SourceControlConnector` and
 *          `IssueTrackerConnector` with their repository, commit, pull request, issue and webhook event types, and the
 *          `PullRequestState`, `SourceControlEventKind`, `TrackedIssueState` and `IssueTrackerEventKind` words, STA-3551),
 *          until `stackra gen` writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. The leaf: it imports no other entry of this package (only
 *           `@stackra/contracts`, and the `Money` and `Address` types of `@stackra/money` and `@stackra/validation`).
 *           Each is exported here only, never from `.` (ADR 0294 decision 15). `ConnectionStore` and `ConnectionHost` stay
 *           in `.`, because their signatures use the `Connection` base, `ConnectionRecord` and `OAuthTokens` of `.`.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision.
 */
export type { AccountMap } from "#contracts/accounting/account-map.type";
export type { AccountMapped } from "#contracts/accounting/account-mapped.type";
export type { AdBatchResult } from "#contracts/ads/ad-batch-result.type";
export type { AdPlatformConnector } from "#contracts/ads/ad-platform-connector.type";
export type { ConversionEvent } from "#contracts/ads/conversion-event.type";
export type { MatchKeys } from "#contracts/ads/match-keys.type";
export type { DevToolUser } from "#contracts/devtools/dev-tool-user.type";
export type { DevToolWebhook } from "#contracts/devtools/dev-tool-webhook.type";
export type { IssueTrackerConnector } from "#contracts/devtools/issue-tracker-connector.type";
export { IssueTrackerEventKind } from "#contracts/devtools/issue-tracker-event-kind.enum";
export type { IssueTrackerEvent } from "#contracts/devtools/issue-tracker-event.type";
export type { PullRequestDraft } from "#contracts/devtools/pull-request-draft.type";
export type { PullRequestPage } from "#contracts/devtools/pull-request-page.type";
export { PullRequestState } from "#contracts/devtools/pull-request-state.enum";
export type { PullRequest } from "#contracts/devtools/pull-request.type";
export type { SourceBranch } from "#contracts/devtools/source-branch.type";
export type { SourceCommitPage } from "#contracts/devtools/source-commit-page.type";
export type { SourceCommitRequest } from "#contracts/devtools/source-commit-request.type";
export type { SourceCommit } from "#contracts/devtools/source-commit.type";
export type { SourceControlConnector } from "#contracts/devtools/source-control-connector.type";
export { SourceControlEventKind } from "#contracts/devtools/source-control-event-kind.enum";
export type { SourceControlEvent } from "#contracts/devtools/source-control-event.type";
export type { SourceFileChange } from "#contracts/devtools/source-file-change.type";
export type { SourceRepositoryPage } from "#contracts/devtools/source-repository-page.type";
export type { SourceRepository } from "#contracts/devtools/source-repository.type";
export type { TrackedIssueDraft } from "#contracts/devtools/tracked-issue-draft.type";
export type { TrackedIssuePage } from "#contracts/devtools/tracked-issue-page.type";
export type { TrackedIssuePatch } from "#contracts/devtools/tracked-issue-patch.type";
export type { TrackedIssueQuery } from "#contracts/devtools/tracked-issue-query.type";
export { TrackedIssueState } from "#contracts/devtools/tracked-issue-state.enum";
export type { TrackedIssue } from "#contracts/devtools/tracked-issue.type";
export type { TrackerProjectPage } from "#contracts/devtools/tracker-project-page.type";
export type { TrackerProject } from "#contracts/devtools/tracker-project.type";
export { EdiMailbox } from "#contracts/edi/edi-mailbox.port";
export type { EdiElement } from "#contracts/edi/edi-element.type";
export type { EdiInterchange } from "#contracts/edi/edi-interchange.type";
export type { EdiMailboxPage } from "#contracts/edi/edi-mailbox-page.type";
export type { EdiMessage } from "#contracts/edi/edi-message.type";
export type { EdiParty } from "#contracts/edi/edi-party.type";
export { EdiSyntax } from "#contracts/edi/edi-syntax.enum";
export { CallStatus } from "#contracts/enums/call-status.enum";
export { ChannelPaymentMethod } from "#contracts/enums/channel-payment-method.enum";
export { EdiDocumentType } from "#contracts/enums/edi-document-type.enum";
export { FraudDecision } from "#contracts/enums/fraud-decision.enum";
export { MobileStore } from "#contracts/enums/mobile-store.enum";
export { PayInputKind } from "#contracts/enums/pay-input-kind.enum";
export { ProviderMode } from "#contracts/enums/provider-mode.enum";
export { ProviderSource } from "#contracts/enums/provider-source.enum";
export { ProvisioningStatus } from "#contracts/enums/provisioning-status.enum";
export { RecordingConsent } from "#contracts/enums/recording-consent.enum";
export { CmsSigner } from "#contracts/ports/cms-signer.port";
export { ConnectionContext } from "#contracts/ports/connection-context.port";
export { ManagedProvisioning } from "#contracts/ports/managed-provisioning.port";
export { MarketContext } from "#contracts/ports/market-context.port";
export { ProviderDefaults } from "#contracts/ports/provider-defaults.port";
export type { AccountingProvider } from "#contracts/types/accounting-provider.type";
export type { CallEvent } from "#contracts/types/call-event.type";
export type { CallInstruction } from "#contracts/types/call-instruction.type";
export type { ChannelListing } from "#contracts/types/channel-listing.type";
export type { ChannelMenu } from "#contracts/types/channel-menu.type";
export type { ChannelMenuItem } from "#contracts/types/channel-menu-item.type";
export type { ChannelModifierGroup } from "#contracts/types/channel-modifier-group.type";
export type { ChannelOrder } from "#contracts/types/channel-order.type";
export type { ChannelOrderLine } from "#contracts/types/channel-order-line.type";
export type { ChannelOrderPage } from "#contracts/types/channel-order-page.type";
export type { ChannelReturn } from "#contracts/types/channel-return.type";
export type { ChannelReturnPage } from "#contracts/types/channel-return-page.type";
export type { CredentialRef } from "#contracts/types/credential-ref.type";
export type { DocumentFile } from "#contracts/types/document-file.type";
export type { DocumentStoreConnector } from "#contracts/types/document-store-connector.type";
export type { EdiConnector } from "#contracts/types/edi-connector.type";
export type { EdiDocument } from "#contracts/types/edi-document.type";
export type { EdiDocumentPage } from "#contracts/types/edi-document-page.type";
export type { FeedItem } from "#contracts/types/feed-item.type";
export type { FraudScore } from "#contracts/types/fraud-score.type";
export type { FraudScoreRequest } from "#contracts/types/fraud-score-request.type";
export type { FraudScoringConnector } from "#contracts/types/fraud-scoring-connector.type";
export type { Fulfilment } from "#contracts/types/fulfilment.type";
export type { FulfilmentProviderConnector } from "#contracts/types/fulfilment-provider-connector.type";
export type { FulfilmentRequest } from "#contracts/types/fulfilment-request.type";
export type { AccountingJournalEntry } from "#contracts/types/accounting-journal-entry.type";
export type { AccountingJournalLine } from "#contracts/types/accounting-journal-line.type";
export type { ManagedCostEvent } from "#contracts/types/managed-cost-event.type";
export type { ManagedResource } from "#contracts/types/managed-resource.type";
export type { McpServerConnector } from "#contracts/types/mcp-server-connector.type";
export type { OutboundCall } from "#contracts/types/outbound-call.type";
export type { PayInput } from "#contracts/types/pay-input.type";
export type { PayInputBatch } from "#contracts/types/pay-input-batch.type";
export type { PayInputReceipt } from "#contracts/types/pay-input-receipt.type";
export type { PayrollConnector } from "#contracts/types/payroll-connector.type";
export type { PostedJournal } from "#contracts/types/posted-journal.type";
export type { ProductFeedConnector } from "#contracts/types/product-feed-connector.type";
export type { ProviderCall } from "#contracts/types/provider-call.type";
export type { ProviderCatalogueEntry } from "#contracts/types/provider-catalogue-entry.type";
export type { ProviderCategoryRecord } from "#contracts/types/provider-category-record.type";
export type { ProviderChoice } from "#contracts/types/provider-choice.type";
export type { ProvisioningRequest } from "#contracts/types/provisioning-request.type";
export type { SalesChannelConnector } from "#contracts/types/sales-channel-connector.type";
export type { SpeechVoice } from "#contracts/types/speech-voice.type";
export type { StoreAccountConnector } from "#contracts/types/store-account-connector.type";
export type { StoreApp } from "#contracts/types/store-app.type";
export type { StoredDocument } from "#contracts/types/stored-document.type";
export type { StoredDocumentPage } from "#contracts/types/stored-document-page.type";
export type { VoiceGateway } from "#contracts/types/voice-gateway.type";
export { AudioDevice } from "#contracts/voice/audio-device.port";
export { AudioEncoding } from "#contracts/voice/audio-encoding.enum";
export { RegionMapSource } from "#contracts/voice/region-map-source.port";
export type { AudioFormat } from "#contracts/voice/audio-format.type";
export type { Speech } from "#contracts/voice/speech.type";
export type { SpeechRequest } from "#contracts/voice/speech-request.type";
export type { Transcript } from "#contracts/voice/transcript.type";
