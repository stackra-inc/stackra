/**
 * Stackra file contract:
 * Purpose: `ASSISTANT_CONFIG_DEFAULTS`, the kit's default `AssistantConfig` values as data: every option of plan
 *          section 5 that has a default (off by default, ask mode only, guarded text, six steps, approvals by risk,
 *          900-second decision tokens, six blocks per answer, 90-day threads, no memory, minors treated strictly when
 *          the age is unknown, the controller disclosure on).
 * Boundary: data only, frozen. A product's own configuration is laid over it (`assistantConfigOf`), and the result is
 *           checked by `ASSISTANT_CONFIG_SCHEMA`. It has no value for what only the product can decide, so a product
 *           that leaves one out fails start-up: its `id`, the model gateway, the system prompt document and the
 *           residency region. Every value is editable later by the same layering (configuration, not code).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 24, 27, 31 and 34); the approved kit plan, section 5.
 */
import type { AssistantConfigLayer } from "#contracts/config/assistant-config-layer.type";

/** The kit's defaults. */
export const ASSISTANT_CONFIG_DEFAULTS: AssistantConfigLayer = Object.freeze({
  v: 1,
  enabled: false,
  public: {
    identity: {
      name: { en: "Assistant", ar: "المساعد" },
      avatar: { kind: "mark" },
      starters: [],
      disclosure: {
        label: { en: "AI-generated", ar: "مُنشأ بالذكاء الاصطناعي" },
        onEveryDraft: true,
      },
      languages: { supported: ["en", "ar"], default: "en", detectPerMessage: true },
    },
    placement: {
      surface: "panel",
      launcher: { kind: "pill", position: "end-bottom", shortcut: "Mod+J", showPending: true },
      panel: { width: 560, maxWidth: 760, side: "end", modal: false },
      native: { detents: [0.6, 0.92] },
      showSteps: true,
      showModel: false,
      commandPalette: true,
      publicMode: false,
    },
    voice: {
      dictation: { enabled: true, order: ["device", "cloud"], onDeviceOnly: false },
      readAloud: { enabled: false },
    },
    attachments: {
      enabled: true,
      kinds: ["image", "pdf", "text"],
      maxFiles: 5,
      maxImages: 4,
      maxBytesPerFile: 10_000_000,
      resizeLongEdge: 1568,
    },
    blocks: {
      allowed: [
        "answer.kpi",
        "answer.kpi_group",
        "answer.chart",
        "answer.table",
        "answer.record_list",
        "answer.properties",
        "answer.timeline",
        "answer.steps",
        "answer.alert",
        "answer.form",
        "answer.actions",
        "answer.suggestions",
        "answer.draft",
        "answer.code",
        "answer.diff",
        "answer.artifact",
        "answer.widget_ref",
        "answer.guide",
        "answer.no_source",
      ],
      product: [],
    },
    qualityModes: ["balanced"],
    defaultMode: "balanced",
    modes: ["ask"],
    memory: { enabled: false, privateChat: true },
    analytics: { feedback: { thumbs: true, reasons: true } },
  },
  server: {
    persona: {
      tone: "plain",
      length: "short",
      guidance: [],
      hardRules: [],
      fixedAnswers: [],
      topics: { refuse: [], handoff: [] },
    },
    models: {
      maxSteps: 6,
      maxToolsPerStep: 10,
      reasoning: "hidden",
      text: "guarded",
      promptCaching: true,
    },
    tools: {
      allow: [],
      pageActions: [],
      approvals: {
        byRisk: { L0: "run", L1: "run", L2: "confirm", L3: "named_approver", L4: "never" },
        ttlSeconds: 900,
        pressSources: ["in_app"],
        stepUp: [],
      },
      askUser: { maxPerTurn: 2, maxOptions: 6, maxTextLength: 300 },
    },
    blocks: {
      limits: { perAnswer: 6, itemsPerBlock: 8, seriesPoints: 24 },
      citations: { required: true, noSourceMarker: true },
    },
    memory: {
      threads: { enabled: true, retentionDays: 90, historyTurns: 12 },
      memory: { enabled: false, neverStore: ["special", "credential", "minor"] },
    },
    limits: {
      rate: { perPersonPerMinute: 20, perTenantPerHour: 600 },
      budget: { perQuestion: 0 },
      perRun: { maxInputTokens: 0, maxOutputTokens: 0 },
      onExhausted: "block",
      payer: "tenant",
    },
    privacy: {
      residency: { zeroRetentionFor: [] },
      deniedRecordKinds: [],
      deniedRoutes: [],
      redactBeforeModel: true,
      outputChecks: ["foreign_ids", "pii"],
      minors: { mode: "off", unknownAgeIsMinor: true },
      retention: { draftsDays: 90, transcriptsDays: 30 },
      controllerDisclosure: true,
    },
    audit: {
      record: "ids_and_counts",
      events: ["decision", "write", "handoff", "config_change", "export", "erase"],
    },
  },
} satisfies AssistantConfigLayer);
