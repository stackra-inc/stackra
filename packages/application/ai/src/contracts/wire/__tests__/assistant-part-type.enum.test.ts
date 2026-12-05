/**
 * Stackra file contract:
 * Purpose: contract tests of the pinned part list: `AssistantPartType` holds exactly ADR 0538 decision 10's fourteen
 *          codes; every part type and every chunk type of `ASSISTANT_CHUNK_FAMILIES` and `ASSISTANT_FRAME_CHUNKS`
 *          still exists in the `ai` package's `UIMessagePart` and `UIMessageChunk` types (a type-level pin, so an AI
 *          SDK range bump that renames one fails the typecheck); and each accepted chunk type is accepted by the AI
 *          SDK's own runtime chunk schema (a runtime pin).
 * Boundary: test only; reads the `ai` types and `uiMessageChunkSchema`, makes no model call.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decision 10 and its Enforcement).
 */
import { Enum } from "@stackra/contracts";
import { describe, expect, expectTypeOf, it } from "@stackra/testing";
import { uiMessageChunkSchema } from "ai";
import type { UIMessageChunk, UIMessagePart, UIDataTypes, UITools } from "ai";

import { ASSISTANT_CHUNK_FAMILIES } from "#contracts/wire/assistant-chunk-families.constant";
import { ASSISTANT_FRAME_CHUNKS } from "#contracts/wire/assistant-frame-chunks.constant";
import { AssistantPartType } from "#contracts/wire/assistant-part-type.enum";

/** Every chunk type the AI SDK defines. */
type ChunkType = UIMessageChunk["type"];

/** Every part type the AI SDK defines. */
type PartType = UIMessagePart<UIDataTypes, UITools>["type"];

/** A minimal valid chunk of each accepted type, for the runtime pin. */
const FIXTURES: Readonly<Record<string, Readonly<Record<string, unknown>>>> = {
  "text-start": { id: "t1" },
  "text-delta": { id: "t1", delta: "Hi" },
  "text-end": { id: "t1" },
  "reasoning-start": { id: "r1" },
  "reasoning-delta": { id: "r1", delta: "…" },
  "reasoning-end": { id: "r1" },
  "source-url": { sourceId: "s1", url: "https://example.com" },
  "source-document": { sourceId: "s2", mediaType: "text/plain", title: "Guide" },
  file: { url: "store://f1", mediaType: "image/png" },
  "tool-input-start": { toolCallId: "c1", toolName: "orders_list" },
  "tool-input-delta": { toolCallId: "c1", inputTextDelta: "{" },
  "tool-input-available": { toolCallId: "c1", toolName: "orders_list", input: {} },
  "tool-input-error": { toolCallId: "c1", toolName: "orders_list", input: {}, errorText: "bad" },
  "tool-output-available": { toolCallId: "c1", output: { rows: 1 } },
  "tool-output-error": { toolCallId: "c1", errorText: "refused" },
  "tool-output-denied": { toolCallId: "c1" },
  "tool-approval-request": { approvalId: "a1", toolCallId: "c1" },
  "start-step": {},
  "finish-step": {},
  finish: {},
  error: { errorText: "guardrail_blocked" },
  "data-blocks": { data: {} },
  "data-ask": { data: {} },
  "data-scope": { data: {} },
  "data-run-event": { data: {} },
  start: {},
  abort: {},
  "message-metadata": { messageMetadata: {} },
};

describe("AssistantPartType", () => {
  it("pins ADR 0538 decision 10's part types, in order", () => {
    expect(Enum.values(AssistantPartType)).toEqual([
      "text",
      "reasoning",
      "source-url",
      "source-document",
      "file",
      "tool-*",
      "tool-approval-request",
      "step-start",
      "finish",
      "error",
      "data-blocks",
      "data-ask",
      "data-scope",
      "data-run-event",
    ]);
  });

  it("maps every chunk family onto a pinned part type, and every part type has a chunk", () => {
    const families = new Set(Object.values(ASSISTANT_CHUNK_FAMILIES));
    expect([...families].sort()).toEqual(Enum.values(AssistantPartType).sort());
  });

  it("names only part types the ai package still defines (type-level pin)", () => {
    // `tool-*` stands for `tool-<name>`; the other three are chunk-only markers.
    type Parts = Exclude<
      AssistantPartType,
      "tool-*" | "tool-approval-request" | "finish" | "error"
    >;
    expectTypeOf<Exclude<Parts, PartType>>().toEqualTypeOf<never>();
    expectTypeOf<"tool-orders_list">().toExtend<PartType>();
    expectTypeOf<
      Exclude<"tool-approval-request" | "finish" | "error", ChunkType>
    >().toEqualTypeOf<never>();
  });

  it("maps only chunk types the ai package still defines (type-level pin)", () => {
    type Accepted = keyof typeof ASSISTANT_CHUNK_FAMILIES | (typeof ASSISTANT_FRAME_CHUNKS)[number];
    expectTypeOf<Exclude<Accepted, ChunkType>>().toEqualTypeOf<never>();
  });

  it("accepts each pinned chunk type through the AI SDK's own chunk schema (runtime pin)", async () => {
    const accepted = [...Object.keys(ASSISTANT_CHUNK_FAMILIES), ...ASSISTANT_FRAME_CHUNKS];
    expect(Object.keys(FIXTURES).sort()).toEqual(accepted.sort());
    const schema = uiMessageChunkSchema();
    for (const type of accepted) {
      const result = await schema.validate?.({ type, ...FIXTURES[type] });
      expect({ type, success: result?.success }).toEqual({ type, success: true });
    }
  });
});
