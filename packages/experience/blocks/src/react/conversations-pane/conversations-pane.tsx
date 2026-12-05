/**
 * Stackra file contract:
 * Purpose: `ConversationsPane`, the person's past conversations beside the assistant: a navigation region with "New
 *          conversation" and `@stackra/ui`'s `ConversationList` (grouped by day, pinned first, with its row menu).
 * Boundary: presentation; the host supplies the list and opens the chosen thread on the kit client, so the pane holds
 *           no thread state of its own (ADR 0538 decision 15). Titles keep their own direction through the list.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 15 and 32); WCAG 2.2 SC 1.3.1, 2.4.1.
 */
import { Button, ConversationList } from "@stackra/ui/react";
import type { ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import type { ConversationsPaneProps } from "#react/conversations-pane/conversations-pane.props";
import { useBlocksText } from "#react/hooks/use-blocks-text";

/** K: the assistant words. */
const K = BLOCKS_KEYS.blocks.assistant;

/** The person's past conversations. */
export function ConversationsPane({
  conversations,
  selectedId,
  onSelect,
  onNew,
  onPinChange,
  onRename,
  onDelete,
  className,
}: ConversationsPaneProps): ReactElement {
  const t = useBlocksText();
  const label = t(K.conversations);
  return (
    <nav
      aria-label={label}
      data-slot="conversations-pane"
      className={["grid content-start gap-3", className].filter(Boolean).join(" ")}
    >
      <Button size="sm" variant="secondary" onPress={onNew}>
        {t(K.new_conversation)}
      </Button>
      <ConversationList
        label={label}
        conversations={conversations}
        selectedId={selectedId}
        onSelect={onSelect}
        {...(onPinChange === undefined ? {} : { onPinChange })}
        {...(onRename === undefined ? {} : { onRename })}
        {...(onDelete === undefined ? {} : { onDelete })}
      />
    </nav>
  );
}
