/**
 * Stackra file contract:
 * Purpose: `createDecisionService(options)`, the assistant's decision service on `RunApprovalRecord`: `issue` turns a
 *          run parked on an approval into a `DecisionRequest` whose token is the run approval id, bound to a hash of
 *          the tool, the stored arguments and the preview, valid for `tools.approvals.ttlSeconds` (900 by default);
 *          `press` accepts it once, from an accepted press source, by the right person (the asker for `approval`, a
 *          named approver other than the asker for `named_approval`), and re-checks inside the write that the run is
 *          still parked on that approval, the approval still pending and the arguments and preview unchanged.
 * Boundary: the binding (hash, owner, approvers, expiry) lives in this process; after a restart a token is unknown and
 *           its press refused (`decision_expired`), never accepted unchecked. Single use holds in two layers: the
 *           in-process claim stops a double press at once, and the run's stored approval (no longer pending once
 *           resumed) stops a press in another process. Nothing here resumes the run: the server does, with
 *           `AgentRuntime.resume`, whose gate re-checks the approval id (ADR 0100 decision 3).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 23 and 24, amendment of 2026-12-05: who presses a `named_approval`).
 */
import type { Actor, Clock, Json } from "@stackra/contracts";
import type { ModelMessage } from "ai";

import { RunApprovalStatus } from "#contracts/enums/run-approval-status.enum";
import { RunStatus } from "#contracts/enums/run-status.enum";
import type { AssistantServerConfig } from "#contracts/config/assistant-server-config.type";
import type { ConversationStore } from "#contracts/ports/conversation-store.port";
import type { RunStore } from "#contracts/ports/run-store.port";
import { AssistantRefusal } from "#contracts/wire/assistant-refusal.enum";
import { DecisionChoice } from "#contracts/wire/decision-choice.enum";
import { DecisionKind } from "#contracts/wire/decision-kind.enum";
import type { DecisionRequest } from "#contracts/wire/decision-request.type";
import { bindingHash } from "#server/functions/binding-hash.function";
import type { DecisionPolicy } from "#server/types/decision-policy.type";
import type { DecisionService } from "#server/types/decision-service.type";

/** What the service keeps about one issued decision. */
interface Binding {
  /** The request sent to the person. */
  readonly request: DecisionRequest;
  /** The thread (conversation) of the run. */
  readonly threadId: string;
  /** The parked run. */
  readonly runId: string;
  /** The parked tool call. */
  readonly toolCallId: string;
  /** The action key. */
  readonly tool: string;
  /** The hash of the tool, arguments and preview. */
  readonly hash: string;
  /** The asker (the human the run acts for). */
  readonly owner: string;
  /** The named approvers, empty when the asker approves. */
  readonly approvers: readonly string[];
  /** When it expires, in epoch milliseconds. */
  readonly expiresAt: number;
  /** True while a press is being checked. */
  pressing: boolean;
  /** True once a press was accepted. */
  used: boolean;
}

/** What the service is built over. */
interface DecisionServiceOptions {
  /** Where runs and their approvals live. */
  readonly runs: RunStore;
  /** Where the parked call's arguments are stored. */
  readonly conversations: ConversationStore;
  /** The current time. */
  readonly clock: Clock;
  /** The effective server configuration (`tools.approvals`). */
  readonly config: AssistantServerConfig;
  /** The host's answers: named approvers, previews, undoability. */
  readonly policy?: DecisionPolicy | undefined;
}

/** The human a principal acts for. */
function humanOf(actor: Actor): Actor {
  let link = actor;
  while (link.onBehalfOf !== undefined) link = link.onBehalfOf;
  return link;
}

/** The stored arguments of `toolCallId`, `undefined` when the conversation has no such call. */
function inputOf(messages: readonly ModelMessage[], toolCallId: string): Json | undefined {
  for (const message of messages) {
    if (message.role !== "assistant" || typeof message.content === "string") continue;
    for (const part of message.content)
      if (part.type === "tool-call" && part.toolCallId === toolCallId) return part.input as Json;
  }
  return undefined;
}

/**
 * A decision service.
 *
 * @example
 * const decisions = createDecisionService({ runs, conversations, clock, config: config.server, policy });
 * const request = await decisions.issue(run, reply.pending);
 * const outcome = await decisions.press({ token, decision: "approve", presser: caller, source: "in_app" });
 */
export function createDecisionService(options: DecisionServiceOptions): DecisionService {
  const { runs, conversations, clock, config, policy } = options;
  const bindings = new Map<string, Binding>();

  /** The hash of the tool, the stored arguments and the preview as they are now. */
  const hashNow = async (threadId: string, toolCallId: string, tool: string) => {
    const input = inputOf(await conversations.messages(threadId), toolCallId) ?? null;
    const preview = policy?.preview?.(tool, input);
    return { preview, hash: await bindingHash({ tool, input, preview: preview ?? null }) };
  };

  return {
    async issue(run, pending) {
      const known = bindings.get(pending.approvalId);
      if (known !== undefined) return known.request;
      const { preview, hash } = await hashNow(run.conversationId, pending.toolCallId, pending.tool);
      const approvers = policy?.approversOf?.(pending.tool, run) ?? [];
      const expiresAt = clock.now().getTime() + config.tools.approvals.ttlSeconds * 1000;
      const request: DecisionRequest = {
        kind: approvers.length > 0 ? DecisionKind.NamedApproval : DecisionKind.Approval,
        token: pending.approvalId,
        expiresAt: new Date(expiresAt).toISOString(),
        ...(preview === undefined ? {} : { preview }),
        undoable: policy?.undoable?.(pending.tool) ?? false,
      };
      bindings.set(pending.approvalId, {
        request,
        threadId: run.conversationId,
        runId: run.id,
        toolCallId: pending.toolCallId,
        tool: pending.tool,
        hash,
        owner: humanOf(run.actor).id,
        approvers,
        expiresAt,
        pressing: false,
        used: false,
      });
      return request;
    },

    async press(press) {
      const binding = bindings.get(press.token);
      if (binding === undefined) return { ok: false, code: AssistantRefusal.DecisionExpired };
      if (binding.used) return { ok: false, code: AssistantRefusal.DecisionUsed };
      if (!config.tools.approvals.pressSources.includes(press.source))
        return { ok: false, code: AssistantRefusal.Forbidden };
      const presser = humanOf(press.presser.actor).id;
      const isNamed = binding.approvers.length > 0;
      // A named approval is never the asker's own: the token on the asker's card does not let them press it.
      const mayPress = isNamed
        ? binding.approvers.includes(presser) && presser !== binding.owner
        : presser === binding.owner;
      if (!mayPress) return { ok: false, code: AssistantRefusal.Forbidden };
      if (clock.now().getTime() >= binding.expiresAt)
        return { ok: false, code: AssistantRefusal.DecisionExpired };
      // A second press while the first is checked: `busy` frees the card if the first fails.
      if (binding.pressing) return { ok: false, code: AssistantRefusal.Busy };
      binding.pressing = true;
      try {
        // The re-check inside the write: the stored run and approval, and the arguments and preview, as they are now.
        const run = await runs.get(binding.runId);
        if (run?.status !== RunStatus.WaitingApproval || run.pending?.approvalId !== press.token)
          return { ok: false, code: AssistantRefusal.DecisionUsed };
        const approval = (await runs.approvals(binding.runId)).find(
          (each) => each.approvalId === press.token,
        );
        if (approval?.status !== RunApprovalStatus.Pending)
          return { ok: false, code: AssistantRefusal.DecisionUsed };
        const { hash } = await hashNow(binding.threadId, binding.toolCallId, binding.tool);
        if (hash !== binding.hash) return { ok: false, code: AssistantRefusal.Forbidden };
        binding.used = true;
        return {
          ok: true,
          threadId: binding.threadId,
          runId: binding.runId,
          granted: press.decision === DecisionChoice.Approve,
          ...(press.decision === DecisionChoice.Change && press.note !== undefined
            ? { change: press.note }
            : {}),
        };
      } finally {
        binding.pressing = false;
      }
    },

    open(threadId) {
      const now = clock.now().getTime();
      return [...bindings.values()]
        .filter((each) => each.threadId === threadId && !each.used && each.expiresAt > now)
        .map((each) => each.request);
    },
  };
}
