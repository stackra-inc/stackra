/**
 * Stackra file contract:
 * Purpose: `ConversationsPaneProps`, the props of `ConversationsPane` in `conversations-pane.tsx`.
 * Boundary: types only; the component and the `./assistant` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0538 (decision 32).
 */
import type { ConversationSummary } from "@stackra/ui/contracts";

/** Props of `ConversationsPane`. */
export interface ConversationsPaneProps {
  /** The person's past conversations; the host lists them (the server's thread list). */
  readonly conversations: readonly ConversationSummary[];
  /** The id of the open conversation. */
  readonly selectedId?: string | null | undefined;
  /** Called with a conversation's id when it is chosen; the host opens it (`client.open(id)`). */
  readonly onSelect: (id: string) => void;
  /** Called when the person starts a new conversation; the host opens one (`client.open(null)`). */
  readonly onNew: () => void;
  /** Called with the id and the new state when Pin or Unpin is chosen; offered only when set. */
  readonly onPinChange?: ((id: string, isPinned: boolean) => void) | undefined;
  /** Called with the id when Rename is chosen; offered only when set. */
  readonly onRename?: ((id: string) => void) | undefined;
  /** Called with the id when Delete is chosen; offered only when set. */
  readonly onDelete?: ((id: string) => void) | undefined;
  /** Classes added to the root. */
  readonly className?: string | undefined;
}
