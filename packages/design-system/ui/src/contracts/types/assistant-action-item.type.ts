/**
 * Stackra file contract:
 * Purpose: `AssistantActionItem`, one action a module contributes to the assistant's action menu ("Write a product description").
 * Boundary: a type only; choosing it runs the slot's `transform` task with its id as the action, so the module's provider
 *           answers it.
 * Runtime: isomorphic
 * Governing contract: ADR 0507 (Ask AI: AI slots in the design system).
 */
/** A contributed assistant action. */
export interface AssistantActionItem {
  /** The action's key, passed as `action` to the `transform` task. */
  readonly id: string;
  /** Its words in the active language. */
  readonly label: string;
  /** A second line: what it does. */
  readonly description?: string | undefined;
}
