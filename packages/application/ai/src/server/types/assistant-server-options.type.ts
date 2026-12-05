/**
 * Stackra file contract:
 * Purpose: `AssistantServerOptions`, what `createAssistantServer` takes: the effective configuration, the agent and the
 *          `AgentRuntime` that runs it, the existing stores (`ConversationStore`, `RunStore`) and the thread log, the
 *          clock, the rate-limit store, the sign-in ticket options, the allowed origins, the host's speech policy, and
 *          the attachment store and office converter.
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
import type { AuditSink } from "#contracts/ports/audit-sink.port";
import type { HandoffTarget } from "#contracts/ports/handoff-target.port";
import type { DecisionStore } from "#contracts/ports/decision-store.port";
import type { FileStore } from "#contracts/ports/file-store.port";
import type { OfficeConverter } from "#contracts/ports/office-converter.port";
import type { ConversationStore } from "#contracts/ports/conversation-store.port";
import type { RunStore } from "#contracts/ports/run-store.port";
import type { ThreadStore } from "#contracts/ports/thread-store.port";
import type { AgentRuntime } from "#core/services/agent-runtime.service";
import type { AgentDefinition } from "#core/types/agent-definition.type";
import type { Intent } from "#core/types/intent.type";
import type { PageContextSources } from "#core/types/page-context-sources.type";
import type { RouteIntentOptions } from "#core/types/route-intent-options.type";
import type { DecisionPolicy } from "#server/types/decision-policy.type";
import type { AssistantCaller } from "#server/types/assistant-caller.type";
import type { AssistantSpeechPolicy } from "#server/types/assistant-speech-policy.type";
import type { TicketOptions } from "#server/types/ticket-options.type";

/** How to build the assistant server. */
export interface AssistantServerOptions {
  /** The product's configuration, and the fallback when `configFor` is absent; its audit settings apply to every
   *  caller. */
  readonly config: AssistantConfig;

  /** The agent the assistant runs. */
  readonly agent: AgentDefinition;

  /** The runtime that runs it; build it over `OfferedToolDispatcherDriver` so only allowed tools are offered. */
  readonly runtime: AgentRuntime;

  /** Where conversations (threads) and their text live. */
  readonly conversations: ConversationStore;

  /** Where runs and their approvals live. */
  readonly runs: RunStore;

  /** Each thread's envelope log. */
  readonly threads: ThreadStore;

  /** Where decision bindings live, shared by every server instance (a press on any replica finds them). */
  readonly decisionStore: DecisionStore;

  /**
   * The caller's effective configuration (`effectiveConfig` over the product, organisation, scope and person
   * layers), resolved per hello and per turn; `config` when absent.
   */
  readonly configFor?: ((caller: AssistantCaller) => AssistantConfig) | undefined;

  /**
   * Re-checks a caller (the session still valid, the person still in the scope): the current caller, or `undefined`
   * to close with 4401. Called at `hello` and before writes at most every `revalidateMs`.
   */
  readonly revalidate?:
    | ((caller: AssistantCaller) => Promise<AssistantCaller | undefined>)
    | undefined;

  /** How long a re-check holds, in milliseconds (30,000 by default). */
  readonly revalidateMs?: number | undefined;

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

  /** Re-checks the page context against the caller (`resolvePageContext`); without it only the app and route reach
   *  the model. */
  readonly pageSources?: PageContextSources | undefined;

  /** The product's intents for the topic checks; without them every turn runs the model. */
  readonly intents?: readonly Intent[] | undefined;

  /** The intent router's options (its model, for a request no phrase matches). */
  readonly intentOptions?: RouteIntentOptions | undefined;

  /** Where a hand-off topic goes; without it a hand-off answers that no human can take it. */
  readonly handoff?: HandoffTarget | undefined;

  /** Where decisions, writes after an approval and hand-offs are audited (ids and counts); none when absent. */
  readonly audit?: AuditSink | undefined;

  /** The words of a tool in the scope line (the host's labels); the action key when absent. */
  readonly toolLabels?: ((tool: string) => string | undefined) | undefined;

  /** How often an SSE stream gets a keep-alive comment, in milliseconds; 0 turns it off. */
  readonly sseHeartbeatMs?: number | undefined;

  /**
   * The host's speech policy: the `SpeechPolicySource` binding `SpeechService` reads (it fits this type).
   * `publicConfig` takes each person's minor answer from it; without it dictation stays on the device for everyone,
   * whatever `privacy.minors` says, so no client is offered a cloud option the speech service would refuse.
   */
  readonly speechPolicy?: AssistantSpeechPolicy | undefined;

  /**
   * Where attachments are kept: the product's storage, binding each file to its person and scope. `upload` keeps files
   * here through `acceptAttachment`, and a `send` may name only files this store holds for the sender; without it
   * `upload` answers `disabled` and a `send` that names attachments is refused.
   */
  readonly files?: FileStore | undefined;

  /** Turns office files into text (an out-of-process converter); without it an office upload is `conversion_failed`. */
  readonly converter?: OfficeConverter | undefined;
}
