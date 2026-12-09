/**
 * Stackra file contract:
 * Purpose: `ChatPartRenderers`, the registry of how each assistant data part is drawn in the chat: one function per
 *          `AssistantPartKind`, typed by the kind's data, its AI SDK data part and the turn's context (its handlers).
 * Boundary: a type only. A host's renderer wins over `defaultChatPartRenderers` for its kind; a kind with neither draws
 *           nothing. The model never sends markup, only the typed data the renderer draws with @stackra/ui.
 * Runtime: browser
 * Governing contract: ADR 0504 (module UI kits); ADR 0507 (Ask AI: AI slots in the design system).
 */
import type { DataUIPart } from "ai";
import type { ReactNode } from "react";

import type { AssistantPartKind } from "#contracts/enums/assistant-part-kind.enum";
import type { AssistantPartData } from "#contracts/types/assistant-part-data.type";
import type { ChatPartOptions } from "#react/chat-surface/chat-part-options.type";

/**
 * How each assistant data part kind is drawn.
 *
 * @example
 * const renderers: ChatPartRenderers = { table: (data) => <DataTable columns={data.columns} rows={data.rows} /> };
 */
export type ChatPartRenderers = {
  readonly [K in AssistantPartKind]?: (
    data: AssistantPartData[K],
    part: DataUIPart<{ readonly [N in `assistant-${K}`]: AssistantPartData[K] }>,
    options: ChatPartOptions,
  ) => ReactNode;
};
