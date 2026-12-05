/**
 * Stackra file contract:
 * Purpose: `ASSISTANT_PUBLIC_CONFIG_SCHEMA`, the zod schema of the public half of `AssistantConfig`, the part the
 *          client receives: identity (the name people see, avatar, greeting, starters, the AI disclosure, languages),
 *          placement (surface, launcher, panel, phone detents), the voice controls, attachments, the allowed block
 *          keys, the quality modes and turn modes, the memory switches and feedback.
 * Boundary: a zod constant, strict at every level, so a misspelt key fails start-up instead of being ignored (the
 *           kit refuses to start the assistant on any error, plan section 5). Holds no secret, tool, model map or
 *           privacy rule: those are the server half. The assistant's name is `identity.name`, never an API name (ADR
 *           0538 decision 3). The disclosure is always on: `onEveryDraft` is the literal `true` (EU AI Act Article 50).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 3, 31 and 34); the approved kit plan, sections 5 and 6.
 */
import { Enum } from "@stackra/contracts";
import { z } from "zod";

import { LOCALIZED_WORDS_SCHEMA } from "#contracts/config/localized-words-schema.constant";
import { AssistantMode } from "#contracts/wire/assistant-mode.enum";

/** A BCP 47 locale. */
const LOCALE = z.string().regex(/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/);

/** A quality mode. */
const QUALITY = z.enum(["fast", "balanced", "smart"]);

/** The public half of the assistant's configuration. */
export const ASSISTANT_PUBLIC_CONFIG_SCHEMA = z.strictObject({
  identity: z.strictObject({
    name: LOCALIZED_WORDS_SCHEMA,
    shortName: LOCALIZED_WORDS_SCHEMA.exactOptional(),
    avatar: z.strictObject({
      kind: z.enum(["mark", "image", "character"]),
      ref: z.string().min(1).max(500).exactOptional(),
    }),
    greeting: LOCALIZED_WORDS_SCHEMA.exactOptional(),
    starters: z
      .array(
        z.strictObject({
          route: z.string().min(1).max(200).exactOptional(),
          roles: z.array(z.string().min(1).max(100)).max(20).exactOptional(),
          prompt: LOCALIZED_WORDS_SCHEMA,
          icon: z.string().min(1).max(64).exactOptional(),
        }),
      )
      .max(20),
    disclosure: z.strictObject({ label: LOCALIZED_WORDS_SCHEMA, onEveryDraft: z.literal(true) }),
    languages: z.strictObject({
      supported: z.array(LOCALE).min(1).max(20),
      default: LOCALE,
      detectPerMessage: z.boolean(),
    }),
  }),
  placement: z.strictObject({
    surface: z.enum(["panel", "sheet", "page", "inline"]),
    launcher: z.strictObject({
      kind: z.enum(["pill", "fab", "icon", "none"]),
      position: z.enum(["top-bar", "end-bottom", "start-bottom"]),
      shortcut: z.string().min(1).max(32).nullable(),
      showPending: z.boolean(),
    }),
    panel: z.strictObject({
      width: z.number().int().min(280).max(1600),
      maxWidth: z.number().int().min(280).max(2400),
      side: z.enum(["end", "start"]),
      modal: z.boolean(),
    }),
    native: z.strictObject({ detents: z.array(z.number().gt(0).max(1)).min(1).max(4) }),
    showSteps: z.boolean(),
    showModel: z.boolean(),
    commandPalette: z.boolean(),
    publicMode: z.boolean(),
  }),
  voice: z.strictObject({
    dictation: z.strictObject({
      enabled: z.boolean(),
      order: z.array(z.enum(["device", "cloud"])).max(2),
      onDeviceOnly: z.boolean(),
    }),
    readAloud: z.strictObject({ enabled: z.boolean() }),
  }),
  attachments: z.strictObject({
    enabled: z.boolean(),
    kinds: z.array(z.enum(["image", "pdf", "text", "csv", "office"])).max(5),
    maxFiles: z.number().int().min(0).max(10),
    maxImages: z.number().int().min(0).max(10),
    maxBytesPerFile: z.number().int().min(0),
    resizeLongEdge: z.union([z.literal(1568), z.literal(2576)]),
  }),
  blocks: z.strictObject({
    allowed: z.array(z.string().min(1).max(200)).max(100),
    product: z.array(z.string().min(1).max(200)).max(100),
  }),
  qualityModes: z.array(QUALITY).min(1).max(3),
  defaultMode: QUALITY,
  modes: z.array(z.enum(Enum.values(AssistantMode) as [AssistantMode, ...AssistantMode[]])).max(4),
  memory: z.strictObject({ enabled: z.boolean(), privateChat: z.boolean() }),
  analytics: z.strictObject({
    feedback: z.strictObject({ thumbs: z.boolean(), reasons: z.boolean() }),
  }),
});
