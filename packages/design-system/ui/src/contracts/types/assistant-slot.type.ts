/**
 * Stackra file contract:
 * Purpose: `AssistantSlot`, the contribution point of @stackra/ui's AI layer: what the AI module puts in `AssistantContext` so the
 *          components' Assistant parts work: whether the assistant is on where a part sits, the one task runner, the contributed
 *          actions, the current screen and the Ask AI panel's state.
 * Boundary: a type only. @stackra/ui stays AI-free: it draws the parts and calls `run`; @stackra/ai/react fills the slot
 *           (`AssistantProvider`), so the dependency runs one way (ADR 0504). With no slot, no assistant part draws.
 * Runtime: isomorphic
 * Governing contract: ADR 0507 (Ask AI: AI slots in the design system); ADR 0504 (module UI kits, one-way dependency); ADR 0021 (AI drafts, the person applies).
 */
import type { AssistantActionItem } from "#contracts/types/assistant-action-item.type";
import type { AssistantScope } from "#contracts/types/assistant-scope.type";
import type { AssistantTasks } from "#contracts/types/assistant-tasks.type";

/** What the AI module provides to the design system's assistant parts. */
export interface AssistantSlot {
  /** Whether the assistant is on here: the workspace's, the screen's and the field's settings, a locked level winning. */
  readonly isEnabled: (scope: AssistantScope) => boolean;
  /** Runs one task; rejects with an `AbortError` when `signal` aborts (Stop). */
  readonly run: <K extends keyof AssistantTasks>(
    task: K,
    input: AssistantTasks[K]["input"],
    signal: AbortSignal,
  ) => Promise<AssistantTasks[K]["output"]>;
  /** Actions modules add to the text action menu. */
  readonly actions?: readonly AssistantActionItem[] | undefined;
  /** The screen the person is on, as the panel names it ("Orders"). */
  readonly screenLabel?: string | undefined;
  /** The Ask AI panel: open (with a first question), closed, and the question it was opened with. */
  readonly panel: {
    readonly isOpen: boolean;
    readonly question: string | undefined;
    readonly open: (question?: string) => void;
    readonly close: () => void;
  };
}
