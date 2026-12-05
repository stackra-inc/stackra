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
import { Button, Reasoning, ScopeLine, Sources, ToolCallCard } from "@stackra/ui/react";
import { useContext, type ReactElement, type ReactNode } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import { navigateTargetOf } from "#core/functions/navigate-target-of.function";
import { storeLinkKeyOf } from "#core/functions/store-link-key-of.function";
import { toolCallOf } from "#core/functions/tool-call-of.function";
import { AnswerBlocks } from "#react/answer-blocks/answer-blocks";
import { AssistantAsk } from "#react/assistant-ask/assistant-ask";
import { AssistantHostContext } from "#react/assistant-host/assistant-host-context";
import type { AssistantPartsProps } from "#react/assistant-thread/assistant-parts.props";
import { useBlocksText } from "#react/hooks/use-blocks-text";

/** K: the assistant words. */
const K = BLOCKS_KEYS.blocks.assistant;

/** A message's parts, drawn. */
export function AssistantParts({ parts }: AssistantPartsProps): ReactElement {
  const t = useBlocksText();
  const { reply, openFile, allowedOrigins } = useContext(AssistantHostContext);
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
      body.push(<ToolCallCard key={key} {...toolCallOf(part)} />);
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
      const name = part.filename ?? t(K.file);
      // A `store:<key>` link names a file in the product's storage: the host opens it (`openFile`), and without that
      // verb only its name shows. Any other link stays a link.
      const stored = storeLinkKeyOf(part.url);
      // Any other link follows the phone's rules: an app path, or an `https:` URL on `allowedOrigins`, with its host
      // named beside it; anything else shows the name only.
      const link = stored === undefined ? navigateTargetOf(part.url, allowedOrigins) : undefined;
      if (stored !== undefined && openFile !== undefined)
        body.push(
          <Button
            key={key}
            size="sm"
            variant="tertiary"
            data-slot="assistant-file"
            onPress={() => openFile(stored)}
          >
            {name}
          </Button>,
        );
      else if (link !== undefined)
        body.push(
          <a key={key} href={link.href} data-slot="assistant-file" className="text-sm underline">
            {name}
            {link.external === undefined ? null : (
              <span className="ms-1 text-xs text-muted">({link.external})</span>
            )}
          </a>,
        );
      else
        body.push(
          <span key={key} dir="auto" data-slot="assistant-file" className="text-sm">
            {name}
          </span>,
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
