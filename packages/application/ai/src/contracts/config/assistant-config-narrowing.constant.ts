/**
 * Stackra file contract:
 * Purpose: `ASSISTANT_CONFIG_NARROWING`, the rule by which an organisation, tenant or person layer may change each
 *          path of `AssistantConfig`: turn a switch off (`and`), turn a safeguard on (`or`), lower a number (`min`),
 *          keep fewer of an allow-list (`subset`), add to a deny-list (`union`), move to a stricter step of an ordered
 *          choice (`stricter`), pick a default from a narrowed list (`pick`), or write its own words (`content`).
 * Boundary: data only, frozen. A path with no rule cannot be changed by a layer at all (placement, the gateway, the
 *           prompt, residency's region): a layer never widens and never touches what the product alone decides
 *           (ADR 0538 decision 31; plan section 5, "tenant content is not widening"). The AI disclosure's label is
 *           the product's alone, and `content` paths are written by the organisation and scope layers only, never by
 *           the person's layer. `effectiveConfig` reads this
 *           table and holds only the mechanism.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 27 and 31); the approved kit plan, section 5 (tenant layering).
 */

/** One narrowing rule. */
type Rule =
  | { readonly rule: "and" | "or" | "min" | "subset" | "union" | "content" }
  | { readonly rule: "stricter"; readonly order: readonly string[] }
  | { readonly rule: "pick"; readonly from: string };

/** An ordered choice, from most capable to most strict. */
const stricter = (...order: string[]): Rule => ({ rule: "stricter", order });

/** The approval handling of one risk level, from running freely to never. */
const HANDLING = stricter("run", "confirm", "named_approver", "never");

/** Every path a layer may change, with its rule. */
export const ASSISTANT_CONFIG_NARROWING: Readonly<Record<string, Rule>> = Object.freeze({
  enabled: { rule: "and" },
  "public.identity.name": { rule: "content" },
  "public.identity.shortName": { rule: "content" },
  "public.identity.avatar": { rule: "content" },
  "public.identity.greeting": { rule: "content" },
  "public.identity.starters": { rule: "content" },
  "public.identity.languages.supported": { rule: "subset" },
  "public.identity.languages.default": {
    rule: "pick",
    from: "public.identity.languages.supported",
  },
  "public.identity.languages.detectPerMessage": { rule: "and" },
  "public.voice.dictation.enabled": { rule: "and" },
  "public.voice.dictation.order": { rule: "subset" },
  "public.voice.dictation.onDeviceOnly": { rule: "or" },
  "public.voice.readAloud.enabled": { rule: "and" },
  "public.attachments.enabled": { rule: "and" },
  "public.attachments.kinds": { rule: "subset" },
  "public.attachments.maxFiles": { rule: "min" },
  "public.attachments.maxImages": { rule: "min" },
  "public.attachments.maxBytesPerFile": { rule: "min" },
  "public.blocks.allowed": { rule: "subset" },
  "public.blocks.product": { rule: "subset" },
  "public.qualityModes": { rule: "subset" },
  "public.defaultMode": { rule: "pick", from: "public.qualityModes" },
  "public.modes": { rule: "subset" },
  "public.memory.enabled": { rule: "and" },
  "public.analytics.feedback.thumbs": { rule: "and" },
  "public.analytics.feedback.reasons": { rule: "and" },
  "server.persona.guidance": { rule: "content" },
  "server.persona.fixedAnswers": { rule: "content" },
  "server.persona.hardRules": { rule: "union" },
  "server.persona.topics.allowed": { rule: "subset" },
  "server.persona.topics.refuse": { rule: "union" },
  "server.persona.topics.handoff": { rule: "union" },
  "server.models.maxSteps": { rule: "min" },
  "server.models.maxToolsPerStep": { rule: "min" },
  "server.models.reasoning": stricter("summary", "hidden"),
  "server.models.text": stricter("stream", "guarded"),
  "server.tools.allow": { rule: "subset" },
  "server.tools.pageActions": { rule: "subset" },
  "server.tools.approvals.byRisk.L0": HANDLING,
  "server.tools.approvals.byRisk.L1": HANDLING,
  "server.tools.approvals.byRisk.L2": HANDLING,
  "server.tools.approvals.byRisk.L3": HANDLING,
  "server.tools.approvals.byRisk.L4": HANDLING,
  "server.tools.approvals.ttlSeconds": { rule: "min" },
  "server.tools.approvals.pressSources": { rule: "subset" },
  "server.tools.approvals.stepUp": { rule: "union" },
  "server.tools.askUser.maxPerTurn": { rule: "min" },
  "server.tools.askUser.maxOptions": { rule: "min" },
  "server.tools.askUser.maxTextLength": { rule: "min" },
  "server.blocks.limits.perAnswer": { rule: "min" },
  "server.blocks.limits.itemsPerBlock": { rule: "min" },
  "server.blocks.limits.seriesPoints": { rule: "min" },
  "server.blocks.citations.required": { rule: "or" },
  "server.blocks.citations.noSourceMarker": { rule: "or" },
  "server.memory.threads.enabled": { rule: "and" },
  "server.memory.threads.retentionDays": { rule: "min" },
  "server.memory.threads.historyTurns": { rule: "min" },
  "server.memory.memory.enabled": { rule: "and" },
  "server.memory.memory.neverStore": { rule: "union" },
  "server.limits.rate.perPersonPerMinute": { rule: "min" },
  "server.limits.rate.perTenantPerHour": { rule: "min" },
  "server.limits.budget.perQuestion": { rule: "min" },
  "server.limits.perRun.maxInputTokens": { rule: "min" },
  "server.limits.perRun.maxOutputTokens": { rule: "min" },
  "server.limits.onExhausted": stricter("fast_only", "block"),
  "server.privacy.residency.zeroRetentionFor": { rule: "union" },
  "server.privacy.deniedRecordKinds": { rule: "union" },
  "server.privacy.deniedRoutes": { rule: "union" },
  "server.privacy.redactBeforeModel": { rule: "or" },
  "server.privacy.outputChecks": { rule: "union" },
  "server.privacy.minors.mode": stricter("off", "strict"),
  "server.privacy.minors.unknownAgeIsMinor": { rule: "or" },
  "server.privacy.retention.draftsDays": { rule: "min" },
  "server.privacy.retention.transcriptsDays": { rule: "min" },
  "server.privacy.controllerDisclosure": { rule: "or" },
  "server.audit.events": { rule: "union" },
});
