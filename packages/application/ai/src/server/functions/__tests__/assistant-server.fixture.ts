/**
 * Stackra file contract:
 * Purpose: `kit`, the test fixtures of the assistant server: an `AgentRuntime` over the memory stores and AI SDK's mock language
 *          model, a dispatcher that parks `legal.letter.send` on approval `apr_1`, an enabled assistant configuration,
 *          a fake server socket that records every frame, a memory rate-limit store and a memory nonce claim, and
 *          `serverOf` building a server over all of them.
 * Boundary: test only. No network: the model is `MockLanguageModelV4`, the sockets are in memory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decision 39: kit tests use the AI SDK mock model).
 */
import { MemoryRateLimitStoreDriver } from "@stackra/actions";
import { type DiscoveryService, Driver } from "@stackra/container";
import { type Actor, ActorKind, Clock, Realm } from "@stackra/contracts";
import { EventOutbox } from "@stackra/events/contracts";
import type { RecordedEvent } from "@stackra/events/contracts";
import { simulateReadableStream } from "ai";
import { MockLanguageModelV4 } from "ai/test";

import { ToolCallOutcome } from "#contracts/enums/tool-call-outcome.enum";
import { AgentModels } from "#contracts/ports/agent-models.port";
import { AgentQueue } from "#contracts/ports/agent-queue.port";
import { InstructionSource } from "#contracts/ports/instruction-source.port";
import type { ConversationStore } from "#contracts/ports/conversation-store.port";
import type { RunStore } from "#contracts/ports/run-store.port";
import { ToolDispatcher } from "#contracts/ports/tool-dispatcher.port";
import type { AgentTool } from "#contracts/types/agent-tool.type";
import type { ToolCallContext } from "#contracts/types/tool-call-context.type";
import type { ToolCallResult } from "#contracts/types/tool-call-result.type";
import type { AssistantServerMessage } from "#contracts/wire/assistant-server-message.type";
import { AGENT_REGISTRY } from "#core/constants/agent-registry.constant";
import { MemoryConversationStoreDriver } from "#core/drivers/memory-conversation-store.driver";
import { MemoryDecisionStoreDriver } from "#core/drivers/memory-decision-store.driver";
import { MemoryRunStoreDriver } from "#core/drivers/memory-run-store.driver";
import { MemoryThreadStoreDriver } from "#core/drivers/memory-thread-store.driver";
import { assistantConfigOf } from "#core/functions/assistant-config-of.function";
import { AiMeter } from "#core/services/ai-meter.service";
import { AgentRuntime } from "#core/services/agent-runtime.service";
import type { AgentDefinition } from "#core/types/agent-definition.type";
import { createAssistantServer } from "#server/functions/create-assistant-server.function";
import type { AssistantServerOptions } from "#server/types/assistant-server-options.type";
import type { AssistantSocket } from "#server/types/assistant-socket.type";

/** The fixed time of every test. */
const NOW = new Date("2026-12-05T09:00:00.000Z");

/** The signed-in person. */
const HUMAN: Actor = { kind: ActorKind.User, id: "usr_1", realm: Realm.Customer, scopeId: "scp_1" };

/** Another person. */
const OTHER: Actor = { kind: ActorKind.User, id: "usr_2", realm: Realm.Customer, scopeId: "scp_1" };

/** The assistant's agent. */
const AGENT: AgentDefinition = { key: "kit_assistant", task: "chat", tools: [], maxSteps: 8 };
AGENT_REGISTRY.set(AGENT.key, AGENT);

/** The allowed origin. */
const ORIGIN = "https://app.example.com";

/** An enabled configuration with the kit's defaults. */
const CONFIG = assistantConfigOf({
  id: "kit",
  enabled: true,
  server: {
    models: { gateway: "mock" },
    persona: { systemPromptRef: "doc.assistant" },
    privacy: { residency: { region: "eu" } },
    tools: { allow: ["legal.letter.send"] },
  },
} as never);

const usage = {
  inputTokens: { total: 10, noCache: 10, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 5, text: 5, reasoning: undefined },
};

/** A streamed model answer of `text`. */
const streamedText = (value: string) => ({
  stream: simulateReadableStream({
    chunks: [
      { type: "text-start" as const, id: "t1" },
      { type: "text-delta" as const, id: "t1", delta: value },
      { type: "text-end" as const, id: "t1" },
      {
        type: "finish" as const,
        finishReason: { unified: "stop" as const, raw: undefined },
        usage,
      },
    ],
  }),
});

/** A streamed model step that calls `legal_letter_send`. */
const streamedCall = (toolCallId: string, input: object = { to: "client" }) => ({
  stream: simulateReadableStream({
    chunks: [
      {
        type: "tool-call" as const,
        toolCallId,
        toolName: "legal_letter_send",
        input: JSON.stringify(input),
      },
      {
        type: "finish" as const,
        finishReason: { unified: "tool-calls" as const, raw: undefined },
        usage,
      },
    ],
  }),
});

/** A settled (generate) model answer of `text`. */
const generatedText = (value: string) => ({
  content: [{ type: "text" as const, text: value }],
  finishReason: { unified: "stop" as const, raw: undefined },
  usage,
  warnings: [],
});

/** A settled (generate) model step that calls `legal_letter_send`. */
const generatedCall = (toolCallId: string, input: object = { to: "client" }) => ({
  content: [
    {
      type: "tool-call" as const,
      toolCallId,
      toolName: "legal_letter_send",
      input: JSON.stringify(input),
    },
  ],
  finishReason: { unified: "tool-calls" as const, raw: undefined },
  usage,
  warnings: [],
});

/** The clock of every test. */
class FixedClock extends Clock {
  /** The time; tests move it. */
  at = new Date(NOW);

  now(): Date {
    return new Date(this.at);
  }
}

/** Offers `legal_letter_send`, parking it on `apr_1` until it comes back with that approval. */
class Dispatcher extends Driver(ToolDispatcher) {
  readonly calls: ToolCallContext[] = [];

  readonly tool: AgentTool = {
    name: "legal_letter_send",
    action: "legal.letter.send@1",
    inputSchema: { type: "object", properties: { to: { type: "string" } } },
    mode: "apply",
  };

  async tools(): Promise<readonly AgentTool[]> {
    return [this.tool];
  }

  async call(_tool: AgentTool, _input: unknown, ctx: ToolCallContext): Promise<ToolCallResult> {
    this.calls.push(ctx);
    return ctx.approvalId === "apr_1"
      ? { outcome: ToolCallOutcome.Ok, output: { sent: true, letter: "let_7x9k2m4p" } }
      : { outcome: ToolCallOutcome.ApprovalRequired, approvalId: "apr_1" };
  }
}

/** Drops every outbox write. */
class Outbox extends EventOutbox {
  override async write(_records: readonly RecordedEvent[]): Promise<void> {}
}

/** A server socket that records each frame and its close. */
class FakeSocket implements AssistantSocket {
  readonly frames: AssistantServerMessage[] = [];

  readonly send = (data: string): void => {
    this.frames.push(JSON.parse(data) as AssistantServerMessage);
  };

  readonly close = (code: number): void => {
    this.closedWith = code;
  };

  closedWith: number | undefined;

  /** The frames of `type`. */
  of<T extends AssistantServerMessage["type"]>(
    type: T,
  ): Extract<AssistantServerMessage, { type: T }>[] {
    return this.frames.filter(
      (frame): frame is Extract<AssistantServerMessage, { type: T }> => frame.type === type,
    );
  }

  /** Resolves once a frame matching `test` has arrived. */
  async waitFor(test: (frame: AssistantServerMessage) => boolean, ms = 2000): Promise<void> {
    const start = Date.now();
    while (!this.frames.some(test)) {
      if (Date.now() - start > ms) throw new Error("waitFor: no matching frame");
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 5);
      });
    }
  }
}

/** A memory nonce claim with the shape of `EdgeNonceStore.claim`. */
function memoryClaim(): (nonce: string, ttlSeconds: number) => Promise<boolean> {
  const claimed = new Set<string>();
  return async (nonce) => {
    if (claimed.has(nonce)) return false;
    claimed.add(nonce);
    return true;
  };
}

/** An HMAC key for tickets. */
async function ticketKey(): Promise<CryptoKey> {
  return globalThis.crypto.subtle.generateKey({ name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);
}

/** A runtime over memory stores (or the `shared` ones) whose model answers with `answers`, one per model call. */
function runtimeOf(
  answers: readonly unknown[],
  generated: readonly unknown[] = [],
  shared?: { readonly conversations: ConversationStore; readonly runs: RunStore },
) {
  const conversations = shared?.conversations ?? new MemoryConversationStoreDriver();
  const runs = shared?.runs ?? new MemoryRunStoreDriver();
  const threads = new MemoryThreadStoreDriver();
  const dispatcher = new Dispatcher();
  const clock = new FixedClock();
  let streamed = 0;
  let settled = 0;
  const model = new MockLanguageModelV4({
    doStream: async () => answers[streamed++] as never,
    doGenerate: async () => generated[settled++] as never,
  });
  const runtime = new AgentRuntime(
    conversations,
    runs,
    dispatcher,
    new (class extends Driver(AgentModels) {
      async model() {
        return model;
      }
    })(),
    new (class extends Driver(InstructionSource) {
      async instructions(): Promise<string> {
        return "You help.";
      }
    })(),
    new (class extends Driver(AgentQueue) {
      async enqueue(): Promise<void> {}
    })(),
    clock,
    new AiMeter(new Outbox(), clock),
    { getAll: () => [] } as unknown as DiscoveryService,
  );
  const decisionStore = new MemoryDecisionStoreDriver();
  return { runtime, conversations, runs, threads, dispatcher, clock, model, decisionStore };
}

/** A server over `runtimeOf(answers)` with the given overrides. */
async function serverOf(
  answers: readonly unknown[],
  overrides: Partial<AssistantServerOptions> = {},
  generated: readonly unknown[] = [],
) {
  const parts = runtimeOf(answers, generated);
  const options: AssistantServerOptions = {
    config: CONFIG,
    agent: AGENT,
    runtime: parts.runtime,
    conversations: parts.conversations,
    runs: parts.runs,
    threads: parts.threads,
    decisionStore: parts.decisionStore,
    clock: parts.clock,
    rateLimits: new MemoryRateLimitStoreDriver(),
    tickets: { key: await ticketKey(), claim: memoryClaim() },
    origins: [ORIGIN],
    sseHeartbeatMs: 0,
    ...overrides,
  };
  return { ...parts, options, server: createAssistantServer(options) };
}

/** A socket accepted with the cookie caller `HUMAN` from the allowed origin. */
function cookieSocket(server: ReturnType<typeof createAssistantServer>) {
  const socket = new FakeSocket();
  const connection = server.accept(socket, { caller: { actor: HUMAN }, origin: ORIGIN });
  const send = (message: object | string) =>
    connection.receive(typeof message === "string" ? message : JSON.stringify(message));
  return { socket, connection, send };
}

/** Every fixture of the assistant server tests. */
export const kit = Object.freeze({
  NOW,
  HUMAN,
  OTHER,
  AGENT,
  ORIGIN,
  CONFIG,
  streamedText,
  streamedCall,
  generatedText,
  generatedCall,
  FixedClock,
  Dispatcher,
  FakeSocket,
  memoryClaim,
  ticketKey,
  runtimeOf,
  serverOf,
  cookieSocket,
});
