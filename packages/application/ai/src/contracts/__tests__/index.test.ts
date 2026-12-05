/**
 * Stackra file contract:
 * Purpose: the consumer contract of the `./contracts` entry of @stackra/ai: the six runtime ports, the run
 *          enums, the client tool enums, the Tamo part enums, the `PageReader` port and `PageReadRefusal` are exported, nothing else is as a value, and the exchanged records resolve;
 *          the reply to an ask has the neutral name `AskReply` (ADR 0538 decision 18), and the assistant wire
 *          contract's enums, limits, schemas and `assistantPartTypeOf`, the version 1 page context, the decision
 *          schemas, catalogue v1 and the configuration schemas are exported (decisions 10 to 12, 17, 21 to 24, 31).
 * Boundary: test only; imports the stand-in barrel through its `#contracts` alias.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0294 (decision 15); STA-781; ADR 0450; ADR 0490; ADR 0538.
 */
import { describe, expect, expectTypeOf, it } from "@stackra/testing";

import * as contracts from "#contracts/index";
import type {
  AskReply,
  ClientToolRow,
  PageReading,
  PageReadResult,
  ProductHint,
  RecordScope,
  RunRecord,
  TamoDataPartType,
  TamoPartData,
  TamoPartKind,
  ToolCallRecord,
  ToolCallResult,
} from "#contracts/index";

describe("@stackra/ai/contracts", () => {
  it("exports exactly its ports and enums", () => {
    expect(Object.keys(contracts).sort()).toEqual([
      "A2aDirection",
      "ANSWER_CATALOGUE",
      "ANSWER_HANDLE_SCHEMA",
      "ANSWER_LABEL_SCHEMA",
      "ANSWER_NODE_SCHEMA",
      "ANSWER_REF_SCHEMA",
      "ASK_PART_SCHEMA",
      "ASK_REPLY_SCHEMA",
      "ASSISTANT_CHUNK_FAMILIES",
      "ASSISTANT_CHUNK_SCHEMA",
      "ASSISTANT_CLIENT_MESSAGE_SCHEMA",
      "ASSISTANT_CONFIG_NARROWING",
      "ASSISTANT_CONFIG_SCHEMA",
      "ASSISTANT_FRAME_CHUNKS",
      "ASSISTANT_PUBLIC_CONFIG_SCHEMA",
      "ASSISTANT_RUN_STATE_SCHEMA",
      "ASSISTANT_SERVER_CONFIG_SCHEMA",
      "ASSISTANT_SERVER_MESSAGE_SCHEMA",
      "ASSISTANT_WIRE_LIMITS",
      "ATTACHMENT_LIMITS",
      "ATTACHMENT_MEDIA_TYPES",
      "ATTACHMENT_REF_SCHEMA",
      "AgentModels",
      "AgentQueue",
      "AnswerValidator",
      "AskMode",
      "AssistantMode",
      "AssistantPartType",
      "AssistantRefusal",
      "AuditSink",
      "BLOCKS_PART_SCHEMA",
      "ClientToolKind",
      "ConversationStore",
      "DECISION_PREVIEW_SCHEMA",
      "DECISION_REQUEST_SCHEMA",
      "DataRightsHook",
      "DecisionChoice",
      "DecisionKind",
      "DecisionStore",
      "FileStore",
      "HISTORY_TURN_SCHEMA",
      "HandoffTarget",
      "InstructionSource",
      "LOCALIZED_WORDS_SCHEMA",
      "OfficeConverter",
      "PAGE_CONTEXT_V1_SCHEMA",
      "PageReadRefusal",
      "PageReader",
      "RUN_EVENT_PART_SCHEMA",
      "RunApprovalStatus",
      "RunStatus",
      "RunStore",
      "SCOPE_PART_SCHEMA",
      "SurfaceKind",
      "TamoChartKind",
      "TamoMetricFormat",
      "TamoPartKind",
      "ThreadStore",
      "ToolCallOutcome",
      "ToolDispatcher",
      "assistantPartTypeOf",
      "checkAnswer",
      "checkAttachment",
      "checkImagePixels",
      "csvSafeCell",
      "csvSafeRows",
      "fitWithin",
      "imageSizeOf",
      "isAppPath",
      "isHttpsLink",
      "isStoreKey",
      "isTextFile",
      "readTamoPart",
      "servedHeadersOf",
      "sniffMediaType",
    ]);
  });

  it("types a client tool row as an L0 tool from the client", () => {
    expectTypeOf<ClientToolRow["from"]>().toEqualTypeOf<"client">();
    expectTypeOf<ClientToolRow["risk"]>().toEqualTypeOf<"L0">();
  });

  it("maps every Tamo part kind to its data and its data part type", () => {
    expectTypeOf<keyof TamoPartData>().toEqualTypeOf<TamoPartKind>();
    expectTypeOf<
      Extract<TamoDataPartType, "data-tamo-widget_ref">
    >().toEqualTypeOf<"data-tamo-widget_ref">();
  });

  it("types the reply to an ask with a neutral name (ADR 0538 decision 18)", () => {
    expectTypeOf<AskReply["askId"]>().toEqualTypeOf<string>();
    expectTypeOf<AskReply["values"]>().toEqualTypeOf<readonly string[] | undefined>();
    expectTypeOf<AskReply["text"]>().toEqualTypeOf<string | undefined>();
    expectTypeOf<AskReply["skip"]>().toEqualTypeOf<true | undefined>();
  });

  it("resolves the exchanged records", () => {
    expectTypeOf<RunRecord["record"]>().toEqualTypeOf<RecordScope | undefined>();
    expectTypeOf<ToolCallRecord["inputHash"]>().toEqualTypeOf<string>();
    expectTypeOf<
      Extract<ToolCallResult, { outcome: "approval_required" }>["approvalId"]
    >().toEqualTypeOf<string>();
    expectTypeOf<Extract<PageReadResult, { ok: true }>["page"]>().toEqualTypeOf<PageReading>();
    expectTypeOf<PageReading["products"]>().toEqualTypeOf<readonly ProductHint[]>();
    expectTypeOf<ProductHint["price"]>().toEqualTypeOf<string | undefined>();
  });
});
