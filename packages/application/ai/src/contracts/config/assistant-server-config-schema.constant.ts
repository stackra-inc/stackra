/**
 * Stackra file contract:
 * Purpose: `ASSISTANT_SERVER_CONFIG_SCHEMA`, the zod schema of the server half of `AssistantConfig`, the part that
 *          never leaves the server: persona and topics, the model gateway and step limits, tools and approvals, block
 *          limits and citations, threads and memory, rate, budget and run limits with the payer, privacy (residency,
 *          denied kinds and routes, output checks, minors, retention, disclosure) and audit.
 * Boundary: a zod constant, strict at every level. References only: a gateway, a prompt document, a tool, a policy
 *           or a hook is named by key, never inlined; provider keys never appear (ADR 0100 decision 14). Literals the
 *           kit never lets a product turn off are typed as literals (`audit.record`). The meter's payer is `tenant`
 *           or `customer` (ADR 0538 decision 34); in a customer app the customer is the controller and the
 *           disclosure ships on.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 24, 27, 31 and 34); the approved kit plan, section 5.
 */
import { z } from "zod";

import { LOCALIZED_WORDS_SCHEMA } from "#contracts/config/localized-words-schema.constant";

/** A key naming something registered elsewhere (a tool, an intent, a policy, a hook). */
const KEY = z.string().min(1).max(200);

/** A risk level's handling. */
const HANDLING = z.enum(["run", "confirm", "named_approver", "never"]);

/** The server half of the assistant's configuration. */
export const ASSISTANT_SERVER_CONFIG_SCHEMA = z.strictObject({
  persona: z.strictObject({
    tone: z.enum(["professional", "friendly", "plain"]),
    length: z.enum(["short", "medium", "long"]),
    guidance: z
      .array(z.strictObject({ audience: KEY.exactOptional(), text: LOCALIZED_WORDS_SCHEMA }))
      .max(50),
    hardRules: z.array(KEY).max(50),
    fixedAnswers: z
      .array(
        z.strictObject({
          match: KEY,
          answer: LOCALIZED_WORDS_SCHEMA,
          sources: z.array(z.url()).max(10).exactOptional(),
        }),
      )
      .max(200),
    topics: z.strictObject({
      allowed: z.array(KEY).max(200).exactOptional(),
      refuse: z.array(KEY).max(200),
      handoff: z.array(KEY).max(200),
    }),
    systemPromptRef: KEY,
  }),
  models: z.strictObject({
    gateway: KEY,
    maxSteps: z.number().int().min(1).max(50),
    maxToolsPerStep: z.number().int().min(1).max(50),
    reasoning: z.enum(["hidden", "summary"]),
    text: z.enum(["stream", "guarded"]),
    promptCaching: z.boolean(),
  }),
  tools: z.strictObject({
    allow: z.array(KEY.refine((key) => key !== "*", { message: "list tools, never *" })).max(500),
    pageActions: z.array(KEY).max(200),
    approvals: z.strictObject({
      byRisk: z.strictObject({
        L0: HANDLING,
        L1: HANDLING,
        L2: HANDLING,
        L3: HANDLING,
        L4: HANDLING,
      }),
      ttlSeconds: z.number().int().min(30).max(86_400),
      pressSources: z
        .array(z.enum(["in_app", "mcp_elicitation", "channel_button", "push"]))
        .min(1)
        .max(4),
      stepUp: z.array(KEY).max(200),
    }),
    askUser: z.strictObject({
      maxPerTurn: z.number().int().min(0).max(10),
      maxOptions: z.number().int().min(2).max(6),
      maxTextLength: z.number().int().min(1).max(2000),
    }),
  }),
  blocks: z.strictObject({
    limits: z.strictObject({
      perAnswer: z.number().int().min(0).max(32),
      itemsPerBlock: z.number().int().min(1).max(12),
      seriesPoints: z.number().int().min(1).max(24),
    }),
    citations: z.strictObject({ required: z.boolean(), noSourceMarker: z.boolean() }),
  }),
  memory: z.strictObject({
    threads: z.strictObject({
      enabled: z.boolean(),
      retentionDays: z.number().int().min(0).max(3650),
      historyTurns: z.number().int().min(0).max(200),
    }),
    memory: z.strictObject({
      enabled: z.boolean(),
      neverStore: z.array(KEY).max(50),
    }),
  }),
  limits: z.strictObject({
    rate: z.strictObject({
      perPersonPerMinute: z.number().int().min(0),
      perTenantPerHour: z.number().int().min(0),
    }),
    budget: z.strictObject({ perQuestion: z.number().int().min(0) }),
    perRun: z.strictObject({
      maxInputTokens: z.number().int().min(0),
      maxOutputTokens: z.number().int().min(0),
    }),
    onExhausted: z.enum(["block", "fast_only"]),
    payer: z.enum(["tenant", "customer"]),
  }),
  privacy: z.strictObject({
    residency: z.strictObject({ region: KEY, zeroRetentionFor: z.array(KEY).max(20) }),
    deniedRecordKinds: z.array(KEY).max(200),
    deniedRoutes: z.array(KEY).max(200),
    redactBeforeModel: z.boolean(),
    outputChecks: z.array(z.enum(["special_words", "foreign_ids", "pii"])).max(3),
    minors: z.strictObject({ mode: z.enum(["off", "strict"]), unknownAgeIsMinor: z.boolean() }),
    retention: z.strictObject({
      draftsDays: z.number().int().min(0).max(3650),
      transcriptsDays: z.number().int().min(0).max(3650),
    }),
    controllerDisclosure: z.boolean(),
  }),
  audit: z.strictObject({
    record: z.literal("ids_and_counts"),
    events: z
      .array(z.enum(["decision", "write", "handoff", "config_change", "export", "erase"]))
      .max(6),
  }),
});
