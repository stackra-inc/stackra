/**
 * Stackra file contract:
 * Purpose: `AssistantPartType`, the pinned list of AI SDK 7 UI message part types the assistant kit accepts in a
 *          message: text, reasoning, the two source kinds, files, tool calls (`tool-*`), approval requests, step
 *          boundaries, the finish and error markers, and the kit's four data parts (`data-blocks`, `data-ask`,
 *          `data-scope`, `data-run-event`).
 * Boundary: an enum (`Enum.of`). The codes keep the AI SDK's own spelling (kebab-case, a tool-owned value, ADR 0231),
 *           and `tool-*` stands for every `tool-<name>` part. The stream chunks each type travels as are mapped in
 *           `ASSISTANT_CHUNK_FAMILIES`; a contract test pins both lists against the `ai` types, so a range bump that
 *           renames a part fails the typecheck instead of a person's screen.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 10); ADR 0155 (AI SDK core is the one model library).
 */
import { Enum } from "@stackra/contracts";

/**
 * A part type the kit accepts.
 *
 * @example
 * if (assistantPartTypeOf(chunk.type) === AssistantPartType.DataBlocks) drawAnswer(chunk.data);
 */
export const AssistantPartType = Enum.of({
  /** Markdown text the person reads (`text-start`, `text-delta`, `text-end` on the stream). */
  Text: "text",
  /** The model's reasoning summary, hidden unless the configuration shows it. */
  Reasoning: "reasoning",
  /** A cited web source, numbered for the citation marker. */
  SourceUrl: "source-url",
  /** A cited document from the product's own knowledge. */
  SourceDocument: "source-document",
  /** A file the answer carries, by the product's own storage reference, never a public link. */
  File: "file",
  /** Any `tool-<name>` part: a tool call's input and output, drawn as a tool call card. */
  Tool: "tool-*",
  /** A parked write that waits for the person's decision (`decide` on the envelope). */
  ToolApprovalRequest: "tool-approval-request",
  /** A step boundary (`start-step` and `finish-step` on the stream). */
  StepStart: "step-start",
  /** The end of the answer, with usage and credit metadata. */
  Finish: "finish",
  /** A stream error, by code; never a stack or a model's raw text. */
  Error: "error",
  /** The answer's generative UI: one validated L2 document of kind `answer` (ADR 0538 decision 22). */
  DataBlocks: "data-blocks",
  /** A question back to the person (`ask_user`); the reply is the envelope's `reply` message. */
  DataAsk: "data-ask",
  /** The scope line: what the answer checked, did not check and changed. */
  DataScope: "data-scope",
  /** A run event of a long-running build or plan run. */
  DataRunEvent: "data-run-event",
});

/** One of the codes above. */
export type AssistantPartType = Enum.Value<typeof AssistantPartType>;
