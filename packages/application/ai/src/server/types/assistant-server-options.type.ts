/**
 * Stackra file contract:
 * Purpose: `AssistantServerOptions`, what `createAssistantServer` takes: the effective configuration, the agent and the
 *          `AgentRuntime` that runs it, the existing stores (`ConversationStore`, `RunStore`) and the thread log, the
 *          clock, the rate-limit store, the sign-in ticket options and the allowed origins.
 * Boundary: a type only. Every port is the host's binding; the server adds no turn loop and no store of its own
 *           (ADR 0538 decision 28). Rate limits reuse `@stackra/actions`' `RateLimitStore`, and the ticket's single-use
 *           claim reuses the shape of `@stackra/app`'s `EdgeNonceStore.claim`.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 28 and 31, amendment of 2026-12-05).
 */
import type { RateLimitStore } from "@stackra/actions/contracts";
import type { Clock } from "@stackra/contracts";

import type { AssistantConfig } from "#contracts/config/assistant-config.type";
import type { AnswerValidator } from "#contracts/ports/answer-validator.port";
import type { ConversationStore } from "#contracts/ports/conversation-store.port";
import type { RunStore } from "#contracts/ports/run-store.port";
import type { ThreadStore } from "#contracts/ports/thread-store.port";
import type { AgentRuntime } from "#core/services/agent-runtime.service";
import type { AgentDefinition } from "#core/types/agent-definition.type";
import type { DecisionPolicy } from "#server/types/decision-policy.type";
import type { TicketOptions } from "#server/types/ticket-options.type";

/** How to build the assistant server. */
export interface AssistantServerOptions {
  /** The effective configuration (`effectiveConfig` over the product, organisation, scope and person layers). */
  readonly config: AssistantConfig;

  /** The agent the assistant runs. */
  readonly agent: AgentDefinition;

  /** The runtime that runs it; build it over `OfferedToolDispatcher` so only allowed tools are offered. */
  readonly runtime: AgentRuntime;

  /** Where conversations (threads) and their text live. */
  readonly conversations: ConversationStore;

  /** Where runs and their approvals live. */
  readonly runs: RunStore;

  /** Each thread's envelope log. */
  readonly threads: ThreadStore;

  /** The current time. */
  readonly clock: Clock;

  /** The token buckets for `limits.rate`; without it the rates are not enforced (a single trusted caller only). */
  readonly rateLimits?: RateLimitStore | undefined;

  /** How sign-in tickets are signed and claimed; without it a connection must come with a cookie caller. */
  readonly tickets?: TicketOptions | undefined;

  /** The origins a cookie-authenticated connection may come from (`https://app.example.com`). */
  readonly origins?: readonly string[] | undefined;

  /** The host's answers about parked tool calls: named approvers, previews, undoability. */
  readonly decisions?: DecisionPolicy | undefined;

  /** Checks each answer document (`@stackra/blocks/answer` binds one); with none, every document is refused. */
  readonly validator?: AnswerValidator | undefined;

  /** The words the `special_words` output check hides (the product's market pack). */
  readonly specialWords?: readonly string[] | undefined;

  /** How often an SSE stream gets a keep-alive comment, in milliseconds; 0 turns it off. */
  readonly sseHeartbeatMs?: number | undefined;
}
