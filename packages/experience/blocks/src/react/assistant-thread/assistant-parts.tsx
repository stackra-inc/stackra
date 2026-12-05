/**
 * Stackra file contract:
 * Purpose: `AssistantParts`, one message's parts drawn in order: text (in its own direction), each tool call as a
 *          `ToolCallCard`, the answer's blocks (`data-blocks`) through `AnswerBlocks`, a question back (`data-ask`) as
 *          `AssistantAsk`, the scope line (`data-scope`) as `ScopeLine`, the reasoning as one `Reasoning` trace, the
 *          sources as one `Sources` list after the text, and attached files as links. Run events draw nothing.
 * Boundary: presentation; it reads only the host context (the reply to an ask). Every part type comes from the kit's
 *           pinned list (ADR 0538 decision 10); a data part is checked against its wire schema again and drawn as "part
 *           of this answer couldn't be shown" when it fails, never silently. A tool's input and result are shortened
 *           to 500 characters for display. Text keeps its own direction (`dir="auto"`), so an Arabic answer reads right
 *           to left in an English page and the reverse.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 10, 18, 22, 32 and 44, amendment of 2026-12-05); ADR 0060 (right to left).
 */
import { ASK_PART_SCHEMA, BLOCKS_PART_SCHEMA, SCOPE_PART_SCHEMA } from "@stackra/ai/contracts";
import { Reasoning, ScopeLine, Sources, ToolCallCard } from "@stackra/ui/react";
import { useContext, type ReactElement, type ReactNode } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import { AnswerBlocks } from "#react/answer-blocks/answer-blocks";
import { AssistantAsk } from "#react/assistant-ask/assistant-ask";
import { AssistantHostContext } from "#react/assistant-host/assistant-host-context";
import type { AssistantPartsProps } from "#react/assistant-thread/assistant-parts.props";
import { useBlocksText } from "#react/hooks/use-blocks-text";

/** K: the assistant words. */
const K = BLOCKS_KEYS.blocks.assistant;

/** The longest tool input value or result shown. */
const SHOWN = 500;

/** A value as display text, cut to `SHOWN` characters. */
const shortText = (value: unknown): string => {
  const text = typeof value === "string" ? value : (JSON.stringify(value) ?? "");
  return text.length > SHOWN ? `${text.slice(0, SHOWN)}…` : text;
};

/** The card state of each AI SDK tool part state. */
const TOOL_STATUS: Readonly<Record<string, "running" | "done" | "failed" | "denied">> =
  Object.freeze({
    "input-streaming": "running",
    "input-available": "running",
    "approval-requested": "running",
    "approval-responded": "running",
    "output-available": "done",
    "output-error": "failed",
    "output-denied": "denied",
  });

/** A tool part's fields, for the cards that render one. */
interface ToolPart {
  readonly type: string;
  readonly toolName?: string;
  readonly state: string;
  readonly input?: unknown;
  readonly output?: unknown;
  readonly errorText?: string;
}

/** A message's parts, drawn. */
export function AssistantParts({ parts }: AssistantPartsProps): ReactElement {
  const t = useBlocksText();
  const { reply } = useContext(AssistantHostContext);
  const notShown = (key: string) => (
    <p key={key} role="alert" data-slot="answer-not-shown" className="m-0 text-sm text-danger">
      {t(K.part_not_shown)}
    </p>
  );
  const body: ReactNode[] = [];
  const steps: { key: string; content: ReactNode }[] = [];
  const sources: { key: string; title?: string; href?: string; description?: string }[] = [];
  let isReasoning = false;
  for (const [index, part] of parts.entries()) {
    const key = String(index);
    if (part.type === "text") {
      body.push(
        <p key={key} dir="auto" data-slot="assistant-text" className="m-0 whitespace-pre-wrap">
          {part.text}
        </p>,
      );
    } else if (part.type === "reasoning") {
      steps.push({ key, content: <span dir="auto">{part.text}</span> });
      isReasoning ||= part.state === "streaming";
    } else if (part.type === "source-url") {
      sources.push({
        key: part.sourceId,
        href: part.url,
        ...(part.title ? { title: part.title } : {}),
      });
    } else if (part.type === "source-document") {
      sources.push({ key: part.sourceId, title: part.title, description: part.mediaType });
    } else if (part.type === "dynamic-tool" || part.type.startsWith("tool-")) {
      const tool = part as unknown as ToolPart;
      const input = tool.input;
      body.push(
        <ToolCallCard
          key={key}
          title={tool.toolName ?? tool.type.slice("tool-".length)}
          status={TOOL_STATUS[tool.state] ?? "running"}
          fields={
            typeof input === "object" && input !== null
              ? Object.entries(input).map(([label, value]) => ({ label, value: shortText(value) }))
              : []
          }
          {...(tool.output === undefined ? {} : { output: shortText(tool.output) })}
          {...(tool.errorText === undefined ? {} : { error: shortText(tool.errorText) })}
        />,
      );
    } else if (part.type === "data-blocks") {
      const checked = BLOCKS_PART_SCHEMA.safeParse(part.data);
      body.push(checked.success ? <AnswerBlocks key={key} part={checked.data} /> : notShown(key));
    } else if (part.type === "data-ask") {
      const checked = ASK_PART_SCHEMA.safeParse(part.data);
      body.push(
        checked.success ? (
          <AssistantAsk
            key={key}
            ask={checked.data}
            onReply={(answer) => reply?.(answer) ?? false}
          />
        ) : (
          notShown(key)
        ),
      );
    } else if (part.type === "data-scope") {
      const checked = SCOPE_PART_SCHEMA.safeParse(part.data);
      body.push(checked.success ? <ScopeLine key={key} {...checked.data} /> : notShown(key));
    } else if (part.type === "file") {
      body.push(
        <a key={key} href={part.url} data-slot="assistant-file" className="text-sm underline">
          {part.filename ?? t(K.file)}
        </a>,
      );
    }
  }
  return (
    <div data-slot="assistant-parts" className="grid gap-2">
      {steps.length === 0 ? null : <Reasoning steps={steps} isStreaming={isReasoning} />}
      {body}
      {sources.length === 0 ? null : <Sources sources={sources} />}
    </div>
  );
}
