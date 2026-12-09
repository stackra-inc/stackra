/**
 * Stackra file contract:
 * Purpose: `AssistantClient`, what runs the assistant's tasks for `AssistantProvider`: the host's transport to the AI service (where `decide`,
 *          the prompts and the agent runtime run with the model's credentials), or `createMockAssistantClient` offline.
 * Boundary: a type only. A client never runs a model in the browser (ADR 0155: the model's key stays in the service); it
 *           rejects with an `AbortError` when the signal aborts.
 * Runtime: isomorphic
 * Governing contract: ADR 0507 (Ask AI: AI slots in the design system); ADR 0504 (module UI kits).
 */
import type { AssistantTasks } from "@stackra/ui/contracts";

import type { AssistantRunContext } from "#react/assistant/assistant-run-context.type";

/** Runs the assistant's tasks. */
export interface AssistantClient {
  /** Runs one assistant task and resolves with its output; rejects with an `AbortError` when `signal` aborts. */
  readonly run: <K extends keyof AssistantTasks>(
    task: K,
    input: AssistantTasks[K]["input"],
    signal: AbortSignal,
    context: AssistantRunContext,
  ) => Promise<AssistantTasks[K]["output"]>;
}
