/**
 * Stackra file contract:
 * Purpose: `AssistantParts` (native), one message's parts drawn in order on a phone: text, the reasoning steps in one
 *          `Reasoning`, each tool call as a line with its status, the answer's blocks (`data-blocks`) through the native
 *          `AnswerBlocks`, a question back (`data-ask`), the scope line (`data-scope`), files, and the sources in one
 *          `Sources` at the end.
 * Boundary: every data part is checked against its zod schema before it is drawn; one that fails shows the
 *           "couldn't be shown" line, never silently (ADR 0538, amendment of 2026-12-05). `ToolCallCard` and `ScopeLine`
 *           have no native part yet, so a tool call is a line with the `ui::tool_call_card.*` status words
 *           (`toolCallOf`, shared with the web) and the scope is three short lists under the `ui::scope_line.*`
 *           headings. A `store:<key>` file opens through the host's `openFile`; any other file only through
 *           `navigate`, and only an app path or an allowed `https:` URL (`navigateTargetOf`); otherwise its name
 *           shows and nothing opens.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 10, 22 and 44, amendment of 2026-12-05); STA-3327.
 */
import { ASK_PART_SCHEMA, BLOCKS_PART_SCHEMA, SCOPE_PART_SCHEMA } from "@stackra/ai/contracts";
import { Link, Reasoning, Sources, Stack, Text } from "@stackra/ui/native";
import { useContext, type ReactElement, type ReactNode } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import { NATIVE_PART_KEYS } from "#core/constants/native-part-keys.constant";
import { navigateTargetOf } from "#core/functions/navigate-target-of.function";
import { storeLinkKeyOf } from "#core/functions/store-link-key-of.function";
import { toolCallOf } from "#core/functions/tool-call-of.function";
import { AnswerBlocks } from "#native/answer-blocks/answer-blocks";
import { AssistantAsk } from "#native/assistant-ask/assistant-ask";
import { AssistantScope } from "#native/assistant-thread/assistant-scope";
import type { AssistantPartsProps } from "#native/assistant-thread/assistant-parts.props";
import { useNativeBlocksText } from "#native/hooks/use-native-blocks-text";
import { AssistantHostContext } from "#react/assistant-host/assistant-host-context";

/** K: the assistant words. */
const K = BLOCKS_KEYS.blocks.assistant;

/** U: the `@stackra/ui` words the native parts reuse. */
const U = NATIVE_PART_KEYS.ui;

/** A message's parts, drawn on a phone. */
export function AssistantParts({ parts }: AssistantPartsProps): ReactElement {
  const t = useNativeBlocksText();
  const host = useContext(AssistantHostContext);
  const notShown = (key: string) => (
    <Text key={key} type="small" tone="danger" accessibilityRole="alert">
      {t(K.part_not_shown)}
    </Text>
  );
  const body: ReactNode[] = [];
  const steps: { key: string; content: ReactNode }[] = [];
  const sources: { key: string; title?: string; href?: string; description?: string }[] = [];
  let isReasoning = false;
  for (const [index, part] of parts.entries()) {
    const key = String(index);
    if (part.type === "text") {
      body.push(<Text key={key}>{part.text}</Text>);
    } else if (part.type === "reasoning") {
      steps.push({ key, content: <Text type="small">{part.text}</Text> });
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
      const tool = toolCallOf(part);
      body.push(
        <Text key={key} type="small" tone={tool.status === "failed" ? "danger" : "muted"}>
          {`${tool.title} · ${t(U.tool_call_card[tool.status])}`}
        </Text>,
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
            onReply={(reply) => host.reply?.(reply) ?? false}
          />
        ) : (
          notShown(key)
        ),
      );
    } else if (part.type === "data-scope") {
      const checked = SCOPE_PART_SCHEMA.safeParse(part.data);
      body.push(
        checked.success ? <AssistantScope key={key} scope={checked.data} /> : notShown(key),
      );
    } else if (part.type === "file") {
      const name = part.filename ?? t(K.file);
      // A `store:<key>` link is opened by the host (`openFile`); any other link only through `navigate`, and only
      // an app path or an allowed `https:` URL. Otherwise the name shows and nothing opens.
      const stored = storeLinkKeyOf(part.url);
      const link =
        stored === undefined ? navigateTargetOf(part.url, host.allowedOrigins) : undefined;
      const open =
        stored !== undefined && host.openFile !== undefined
          ? () => host.openFile?.(stored)
          : link !== undefined && host.navigate !== undefined
            ? () => host.navigate?.(link.href)
            : undefined;
      body.push(
        open === undefined ? (
          <Text key={key} type="small">
            {name}
          </Text>
        ) : (
          <Link key={key} onPress={open} label={name}>
            {name}
          </Link>
        ),
      );
    }
  }
  return (
    <Stack testID="assistant-parts" gap="sm">
      {steps.length === 0 ? null : <Reasoning steps={steps} isStreaming={isReasoning} />}
      {body}
      {sources.length === 0 ? null : <Sources sources={sources} />}
    </Stack>
  );
}
