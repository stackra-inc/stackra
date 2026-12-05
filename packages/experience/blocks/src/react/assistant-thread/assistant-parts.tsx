/**
 * Stackra file contract:
 * Purpose: `AssistantParts`, one message's parts drawn in order: text (in its own direction), the reasoning as one
 *          `Reasoning` trace, the sources as one `Sources` list after the text, and attached files as links; the part
 *          types the kit pins but this entry does not draw yet (tools, data parts) draw nothing.
 * Boundary: presentation only; it reads no hook. Every part type comes from the kit's pinned list (ADR 0538 decision
 *           10); a `file` URL is already refused on the wire when it is `data:` or `javascript:`. Text keeps its own
 *           direction (`dir="auto"`), so an Arabic answer reads right to left in an English page and the reverse.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 10 and 32); ADR 0060 (right to left).
 */
import { Reasoning, Sources } from "@stackra/ui/react";
import type { ReactElement, ReactNode } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import type { AssistantPartsProps } from "#react/assistant-thread/assistant-parts.props";
import { useBlocksText } from "#react/hooks/use-blocks-text";

/** K: the assistant words. */
const K = BLOCKS_KEYS.blocks.assistant;

/** A message's parts, drawn. */
export function AssistantParts({ parts }: AssistantPartsProps): ReactElement {
  const t = useBlocksText();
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
