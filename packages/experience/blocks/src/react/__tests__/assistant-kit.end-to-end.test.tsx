/**
 * Stackra file contract:
 * Purpose: the assistant kit end to end, in process: the web widget (`AssistantWidget`) and its headless client over
 *          the socket transport, the assistant server (`createAssistantServer` over `AgentRuntime`), and the model
 *          gateways (`createTermsAgentModels` over a fallback chain of `createMockGateway`s). A minor's widget gets
 *          the device-only dictation rules from `AssistantServer.publicConfig` (through the host's
 *          `SpeechPolicySource`, the same binding the gateways' terms facts read), so a cloud adapter is refused with the reason in words, and the minor's turn is
 *          served only by the gateway whose terms accept minors; an adult gets the microphone, the adults' gateway,
 *          and the decision flow (the run parks on an approval, the widget's Approve resumes it once); an attachment
 *          uploaded through `AssistantServer.upload` reaches the gateway as a `store:` link, and another person's file
 *          is refused.
 * Boundary: test only. The socket is an in-memory pipe from the client's `SocketLike` to `AssistantServer.accept`;
 *           the gateways are the kit's mock (no network, no model); the stores are the kit's memory drivers.
 * Runtime: node (vitest, jsdom)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 11, 24 to 29, 39 and the amendment of
 *                     2026-12-05 for the joined branches).
 */
// @vitest-environment jsdom
import {
  Agent,
  AgentRuntime,
  assistantConfigOf,
  MemoryConversationStoreDriver,
  MemoryDecisionStoreDriver,
  MemoryFileStoreDriver,
  MemoryRunStoreDriver,
  MemoryThreadStoreDriver,
} from "@stackra/ai";
import type { ModelProviderDriver } from "@stackra/ai";
import { createAssistantClient, createSocketTransport } from "@stackra/ai/client";
import type { AssistantClient, SocketLike } from "@stackra/ai/client";
import { ToolCallOutcome, ToolDispatcher } from "@stackra/ai/contracts";
import type { AgentTool, ToolCallContext, ToolCallResult } from "@stackra/ai/contracts";
import { createAssistantServer } from "@stackra/ai/server";
import type { AssistantHandshake, AssistantServer } from "@stackra/ai/server";
import {
  createCircuitBreaker,
  createFallbackProvider,
  createTermsAgentModels,
  termsFactsOf,
  termsRequestOf,
} from "@stackra/ai-gateways";
import type { PlainMessage, V4CallOptions } from "@stackra/ai-gateways";
import { createMockGateway } from "@stackra/ai-gateways/mock";
import { Driver } from "@stackra/container";
import { type Actor, ActorKind, Clock, Realm } from "@stackra/contracts";
import { SpeechPolicySource } from "@stackra/integrations/contracts";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { simulateReadableStream, type UIMessageChunk } from "ai";

import { ASSISTANT_FIXTURE } from "#react/__tests__/assistant.fixture";
import { AssistantWidget } from "#react/assistant-widget/assistant-widget";

/** The allowed origin of the app. */
const ORIGIN = "https://app.example.com";

/** A child identity knows. */
const CHILD: Actor = {
  kind: ActorKind.User,
  id: "usr_kid",
  realm: Realm.Customer,
  scopeId: "scp_1",
};

/** An adult identity knows. */
const ADULT: Actor = { kind: ActorKind.User, id: "usr_1", realm: Realm.Customer, scopeId: "scp_1" };

/** The assistant's agent, registered by key so a parked run can resume. */
class KitAgent extends Agent({
  key: "kit_end_to_end",
  task: "chat",
  maxSteps: 4,
}) {}
void KitAgent;

/** The agent definition the server runs. */
const AGENT = { key: "kit_end_to_end", task: "chat", tools: [], maxSteps: 4 } as const;

/** The product's configuration: on, EU, the letter tool allowed, the kit's other defaults. */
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

/** The token usage of a scripted model step. */
const USAGE = {
  inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 1, text: 1, reasoning: undefined },
};

/** The wall clock: the client judges a decision's expiry by its own clock too. */
class WallClock extends Clock {
  now(): Date {
    return new Date();
  }
}

/** The host's speech policy over identity: the child is a minor, the adult is not, EU, data may be kept. */
class KitSpeechPolicyDriver extends Driver(SpeechPolicySource) {
  async minorStatus(person: Actor): Promise<boolean | undefined> {
    return person.id === CHILD.id ? true : person.id === ADULT.id ? false : undefined;
  }

  async minors(): Promise<{ readonly mode: "off"; readonly unknownAgeIsMinor: true }> {
    return { mode: "off", unknownAgeIsMinor: true };
  }

  async residency(): Promise<string | undefined> {
    return "eu";
  }

  async zeroRetention(): Promise<boolean> {
    return false;
  }
}

/** Offers `legal_letter_send` and parks it on `apr_1` until it comes back with that approval. */
class LetterDispatcher extends Driver(ToolDispatcher) {
  readonly calls: ToolCallContext[] = [];

  async tools(): Promise<readonly AgentTool[]> {
    return [
      {
        name: "legal_letter_send",
        action: "legal.letter.send@1",
        inputSchema: { type: "object", properties: { to: { type: "string" } } },
        mode: "apply",
      },
    ];
  }

  async call(_tool: AgentTool, _input: unknown, ctx: ToolCallContext): Promise<ToolCallResult> {
    this.calls.push(ctx);
    return ctx.approvalId === "apr_1"
      ? { outcome: ToolCallOutcome.Ok, output: { sent: true } }
      : { outcome: ToolCallOutcome.ApprovalRequired, approvalId: "apr_1" };
  }
}

/** A cloud dictation adapter that never yields: offered to adults only. */
const CLOUD = {
  onDevice: false,
  start: async function* () {
    // yields nothing
  },
};

/**
 * A mock gateway for `provider` that records each prompt it answers: a request to send the letter streams a tool
 * call first; after the tool ran it says the letter went; with a file it names the file; otherwise it greets.
 */
function scriptedGateway(provider: string, heard: Map<string, string[]>): ModelProviderDriver {
  const gateway = createMockGateway({
    provider,
    answer: (messages: readonly PlainMessage[]) => {
      const text = messages.map((message) => message.content).join("\n");
      heard.set(provider, [...(heard.get(provider) ?? []), text]);
      if (messages.some((message) => message.role === "tool")) return "Letter sent.";
      if (text.includes("store:")) return "That is a receipt.";
      return `Hello from ${provider}.`;
    },
  });
  return {
    provider,
    model(modelId: string, region: string) {
      const inner = gateway.model(modelId, region) as unknown as {
        readonly doStream: (call: V4CallOptions) => Promise<unknown>;
      };
      return {
        ...inner,
        doStream: async (call: V4CallOptions) => {
          const asked = JSON.stringify(call.prompt).includes("Send the letter");
          if (!asked || call.prompt.some((message) => message.role === "tool"))
            return inner.doStream(call);
          heard.set(provider, [...(heard.get(provider) ?? []), "tool call"]);
          return {
            stream: simulateReadableStream({
              chunks: [
                {
                  type: "tool-call",
                  toolCallId: "call_1",
                  toolName: "legal_letter_send",
                  input: JSON.stringify({ to: "client" }),
                },
                {
                  type: "finish",
                  finishReason: { unified: "tool-calls", raw: undefined },
                  usage: USAGE,
                },
              ],
            }),
          };
        },
      };
    },
  } as unknown as ModelProviderDriver;
}

/** The server over the runtime, the gateways and the memory stores, and what each gateway heard. */
function kit(): {
  readonly server: AssistantServer;
  readonly heard: Map<string, string[]>;
  readonly dispatcher: LetterDispatcher;
} {
  const heard = new Map<string, string[]>();
  const conversations = new MemoryConversationStoreDriver();
  const runs = new MemoryRunStoreDriver();
  const dispatcher = new LetterDispatcher();
  const clock = new WallClock();
  // One minors source: the same policy binding serves the server's public config and the gateways' terms facts.
  const speechPolicy = new KitSpeechPolicyDriver();
  // An adults-only provider first, a minors-safe one next: the server's terms facts pick between them.
  const chain = createFallbackProvider({
    provider: "assistant",
    chain: [
      { driver: scriptedGateway("openai", heard), model: "openai/gpt-4o-mini" },
      { driver: scriptedGateway("mock", heard), model: "mock/kit" },
    ],
    breakers: () => createCircuitBreaker({ failures: 3, cooldownMs: 1000, timeoutMs: 5000 }),
    termsOf: termsRequestOf,
    terms: [
      {
        provider: "openai",
        regions: ["eu"],
        zeroRetention: false,
        minors: false,
        dataClasses: ["general"],
      },
      {
        provider: "mock",
        regions: ["eu"],
        zeroRetention: false,
        minors: true,
        dataClasses: ["general"],
      },
    ],
  });
  const models = createTermsAgentModels({
    route: () => ({ driver: chain, model: "default", region: "eu" }),
    facts: (actor) =>
      termsFactsOf({
        actor,
        policy: speechPolicy,
        minors: CONFIG.server.privacy.minors,
        dataClassOf: () => "general",
        zeroRetentionFor: () => false,
      }),
  });
  const runtime = new AgentRuntime(
    conversations,
    runs,
    dispatcher,
    models,
    { instructions: async () => "You help." } as never,
    { enqueue: async () => undefined } as never,
    clock,
    { tokens: async () => undefined } as never,
    { getAll: () => [] } as never,
  );
  const server = createAssistantServer({
    config: CONFIG,
    agent: AGENT,
    runtime,
    conversations,
    runs,
    threads: new MemoryThreadStoreDriver(),
    decisionStore: new MemoryDecisionStoreDriver(),
    clock,
    origins: [ORIGIN],
    sseHeartbeatMs: 0,
    speechPolicy,
    files: new MemoryFileStoreDriver(),
  });
  return { server, heard, dispatcher };
}

type Listener = (event: { readonly data?: unknown; readonly code?: number }) => void;

/** The WebSocket constructor of an in-memory pipe to `server` for the signed-in `handshake`. */
function pipeTo(server: AssistantServer, handshake: AssistantHandshake) {
  return class Pipe implements SocketLike {
    readonly send = (data: string): void => {
      void this.connection.receive(data);
    };

    readonly close = (code = 1000): void => this.drop(code);

    readonly addEventListener = (type: string, listener: Listener): void => {
      this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
    };

    readyState = 0;

    private readonly listeners = new Map<string, Listener[]>();

    private readonly connection;

    constructor() {
      this.connection = server.accept(
        {
          send: (data) => queueMicrotask(() => this.emit("message", { data })),
          close: (code) => this.drop(code),
        },
        handshake,
      );
      queueMicrotask(() => {
        this.readyState = 1;
        this.emit("open", {});
      });
    }

    /** Closes both ends with `code`. */
    drop(code: number): void {
      if (this.readyState === 3) return;
      this.readyState = 3;
      this.connection.closed();
      queueMicrotask(() => this.emit("close", { code }));
    }

    private emit(type: string, event: { readonly data?: unknown; readonly code?: number }): void {
      for (const listener of this.listeners.get(type) ?? []) listener(event);
    }
  };
}

/** A client signed in as `actor`, its thread open, with every chunk it applies. */
async function clientFor(
  server: AssistantServer,
  actor: Actor,
): Promise<{ readonly client: AssistantClient; readonly chunks: UIMessageChunk[] }> {
  const client = createAssistantClient({
    transport: createSocketTransport({
      url: "wss://app.example.com/assistant",
      WebSocket: pipeTo(server, { caller: { actor }, origin: ORIGIN }),
    }),
  });
  const chunks: UIMessageChunk[] = [];
  client.onChunk((chunk) => chunks.push(chunk));
  client.open(null);
  await waitFor(() => {
    expect(client.getSnapshot().state).toBe("idle");
    expect(client.getSnapshot().threadId).not.toBeNull();
  });
  return { client, chunks };
}

/** Mounts the widget open for `actor` with the configuration the server answers for that person. */
async function widgetFor(server: AssistantServer, actor: Actor) {
  const { client, chunks } = await clientFor(server, actor);
  const config = await server.publicConfig({ actor });
  await ASSISTANT_FIXTURE.renderIn(
    "en",
    <AssistantWidget client={client} config={config} dictation={[CLOUD]} defaultOpen />,
  );
  return { client, chunks, config };
}

/** The text the client's chunks carry, joined. */
const textOf = (chunks: readonly UIMessageChunk[]): string =>
  chunks.flatMap((chunk) => (chunk.type === "text-delta" ? [chunk.delta] : [])).join("");

/** Types `text` into the widget's composer and sends it. */
function sendFromWidget(text: string): void {
  fireEvent.change(screen.getByRole("textbox"), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: /send/i }));
}

afterEach(() => {
  cleanup();
});

describe("the assistant kit end to end: widget, server, gateways", () => {
  it("refuses a minor's cloud dictation and serves the minor only through the minors-safe gateway", async () => {
    const { server, heard } = kit();
    const { client, config } = await widgetFor(server, CHILD);
    expect(config.voice.dictation).toMatchObject({ onDeviceOnly: true, order: ["device"] });
    expect(screen.queryByRole("button", { name: "Start recording" })).toBeNull();
    expect(screen.getByText(/needs speech recognition on the device itself/u)).toBeTruthy();
    sendFromWidget("Hi");
    expect(await screen.findByText("Hello from mock.", {}, { timeout: 3000 })).toBeTruthy();
    expect(heard.get("openai")).toBeUndefined();
    client.close();
  });

  it("gives an adult the microphone and the decision flow: the run parks, Approve resumes it once", async () => {
    const { server, heard, dispatcher } = kit();
    const { client, chunks, config } = await widgetFor(server, ADULT);
    expect(config.voice.dictation).toMatchObject({
      onDeviceOnly: false,
      order: ["device", "cloud"],
    });
    expect(screen.getByRole("button", { name: "Start recording" })).toBeTruthy();
    sendFromWidget("Send the letter");
    const approve = await screen.findByRole("button", { name: "Approve" }, { timeout: 3000 });
    expect(client.getSnapshot().state).toBe("waiting_decision");
    await act(async () => fireEvent.click(approve));
    await waitFor(() => expect(client.getSnapshot().decisions).toEqual([]), { timeout: 3000 });
    await waitFor(() => expect(textOf(chunks)).toContain("Letter sent."), { timeout: 3000 });
    expect(dispatcher.calls.map((call) => call.approvalId)).toEqual([undefined, "apr_1"]);
    expect(heard.get("mock")).toBeUndefined();
    client.close();
  });

  it("takes an uploaded file to the gateway as a store link, and refuses another person's file", async () => {
    const { server, heard } = kit();
    const png = new Uint8Array(40);
    png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
    new DataView(png.buffer).setUint32(16, 800);
    new DataView(png.buffer).setUint32(20, 600);
    const mine = await server.upload(
      { actor: ADULT },
      { name: "receipt.png", mediaType: "image/png", bytes: png },
    );
    const theirs = await server.upload(
      { actor: CHILD },
      { name: "theirs.png", mediaType: "image/png", bytes: png },
    );
    if (!mine.ok || !theirs.ok) throw new Error("upload refused");
    const { client, chunks } = await widgetFor(server, ADULT);
    const refusals: string[] = [];
    client.onRefusal((code) => refusals.push(code));
    await act(async () => {
      client.send({ text: "What is this?", attachments: [theirs.ref] });
    });
    await waitFor(() => expect(refusals).toContain("invalid_message"), { timeout: 3000 });
    await act(async () => {
      client.send({ text: "What is this?", attachments: [mine.ref] });
    });
    await waitFor(() => expect(textOf(chunks)).toBe("That is a receipt."), { timeout: 3000 });
    const prompts = heard.get("openai") ?? [];
    expect(prompts.some((prompt) => prompt.includes(`store:${mine.ref.id}`))).toBe(true);
    expect(prompts.some((prompt) => prompt.includes(theirs.ref.id))).toBe(false);
    client.close();
  });
});
