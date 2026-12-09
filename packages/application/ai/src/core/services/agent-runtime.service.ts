/**
 * Stackra file contract:
 * Purpose: `AgentRuntime`, the agent loop on AI SDK core behind `Promptable`: opens or continues the principal's
 *          conversation, stores the prompt, starts a run, offers the model the tools the dispatcher lists, dispatches
 *          every tool call as an action call (Idempotency-Key `runId:toolCallId`), records each step, tool call and
 *          approval, parks the run on the first call the approval gate parks, stores the model's messages, and resumes
 *          a parked run once the approval resolves; `queue` stores a run for a worker, which runs it with `runQueued`.
 *          Every tool call carries the session's bypass switch (`PromptCall.bypass`, `ResumeDecision.bypass`); a
 *          queued run has no session, so its calls carry none. Every bound `GuardrailLayer` checks the prompt before
 *          it is stored and the answer before it is stored (`runGuardrails`; a redaction is what gets stored, a block
 *          fails the run with `GuardrailBlockedError`), and `AiMeter` meters each loop's token usage once, on every
 *          exit (settled, parked, failed or aborted: the tokens of the steps that finished were spent); a meter write
 *          that fails is logged (`AI_METER_FAILED`, through the optional `Logger`) and never hides the run's own error.
 *          A run a model provider ends is stored failed with its `ModelRefusal` code (`modelRefusalOf`), not `error`.
 *          A client tool the turn's surface was offered (`PromptCall.clientTools`) is a tool whose `execute` parks: the
 *          run stores the call, parks as `waiting_client_tool`, emits the `client_tool` part to that surface only
 *          (`PromptCall.onClientTool`) and arms a 30 second timer; `resolveClientTool` validates the surface's answer
 *          and resumes the loop, and `expireClientTool` resumes it with the refusal `client_unavailable`.
 * Boundary: a service over the ai ports (`ConversationStore`, `RunStore`, `ToolDispatcher`, `AgentModels`,
 *           `InstructionSource`, `AgentQueue`), the `Clock`, `AiMeter` and the bound `GuardrailLayer`s (through
 *           `DiscoveryService`, in wiring order); it names no provider, prompt or policy. Text lives only
 *           in the conversation; runs, steps and tool calls hold hashes, codes and counts (ADR 0100 decision 9). A run
 *           acts only as its stored principal, scope and record, never as anything the model says. The tool result of a
 *           parked call is not stored, so the conversation holds exactly one result per call once it resumes. A client
 *           tool never reaches the dispatcher and changes only the viewer's screen. shortcut: the surface's tools, its
 *           emitter and the 30 second timers live in this process; a restart loses them, so a stale parked run is
 *           expired by calling `expireClientTool` once its stored `expiresAt` has passed (a worker sweep), and a run
 *           resumed in another process continues with its server tools only.
 * Runtime: isomorphic
 * Governing contract: ADR 0100 (decisions 2, 3, 5, 9 and 10); ADR 0155 (no hosted gateway); ADR 0227 (no separate
 *                     agent runtime); STA-781; STA-1256 (bypass switch); ADR 0156 (decision 4), ADR 0216 (decision 2),
 *                     STA-1385 (guardrails and meter wired); ADR 0490 (decisions 3 and 4: client tools); STA-1631;
 *                     STA-2608 (`stream`'s UI message chunks); STA-3962 (meter on every exit, typed provider refusals).
 */
import { type DiscoveryService, Service } from "@stackra/container";
import type { Actor, Clock, Json, Logger } from "@stackra/contracts";
import { ForbiddenError, NotFoundError } from "@stackra/errors";
import {
  type AssistantContent,
  createUIMessageStream,
  generateText,
  jsonSchema,
  type LanguageModel,
  type ModelMessage,
  stepCountIs,
  streamText,
  tool,
  type ToolSet,
  type UIMessageChunk,
} from "ai";

import { RunApprovalStatus } from "#contracts/enums/run-approval-status.enum";
import { RunStatus } from "#contracts/enums/run-status.enum";
import { ToolCallOutcome } from "#contracts/enums/tool-call-outcome.enum";
import type { AgentModels } from "#contracts/ports/agent-models.port";
import type { AgentQueue } from "#contracts/ports/agent-queue.port";
import type { ConversationStore } from "#contracts/ports/conversation-store.port";
import type { InstructionSource } from "#contracts/ports/instruction-source.port";
import type { RunStore } from "#contracts/ports/run-store.port";
import type { ToolDispatcher } from "#contracts/ports/tool-dispatcher.port";
import type { AgentTool } from "#contracts/types/agent-tool.type";
import type { ClientToolAnswer } from "#contracts/types/client-tool-answer.type";
import type { ClientToolPart } from "#contracts/types/client-tool-part.type";
import type { ClientToolPending } from "#contracts/types/client-tool-pending.type";
import type { ClientToolRow } from "#contracts/types/client-tool-row.type";
import type { RunRecord } from "#contracts/types/run-record.type";
import type { SurfaceDescriptor } from "#contracts/types/surface-descriptor.type";
import { AGENT_REGISTRY } from "#core/constants/agent-registry.constant";
import { AI_METER_FAILED } from "#core/constants/ai-meter-failed.constant";
import { CLIENT_TOOL_RESULT_SCHEMA } from "#core/constants/client-tool-result-schema.constant";
import { CLIENT_TOOL_TIMEOUT_MS } from "#core/constants/client-tool-timeout.constant";
import { ClientToolNotPendingError } from "#core/errors/client-tool-not-pending.error";
import { GuardrailBlockedError } from "#core/errors/guardrail-blocked.error";
import { modelRefusalOf } from "#core/functions/model-refusal-of.function";
import { runGuardrails } from "#core/functions/run-guardrails.function";
import { GuardrailLayer } from "#core/ports/guardrail-layer.port";
import type { AiMeter } from "#core/services/ai-meter.service";
import type { AgentDefinition } from "#core/types/agent-definition.type";
import type { AgentReply } from "#core/types/agent-reply.type";
import type { AgentStream } from "#core/types/agent-stream.type";
import type { PendingApproval } from "#core/types/pending-approval.type";
import type { PromptCall } from "#core/types/prompt-call.type";
import type { QueuedRun } from "#core/types/queued-run.type";
import type { ResumeDecision } from "#core/types/resume-decision.type";

/** What one model loop accumulates. */
interface LoopState {
  /** The first tool call the gate parked in this loop. */
  paused: PendingApproval | undefined;

  /** The first client tool call the model made in this loop: the run parks on it. */
  client:
    | { readonly toolCallId: string; readonly row: ClientToolRow; readonly input: unknown }
    | undefined;

  /** The session's bypass switch, passed to every tool call. */
  readonly bypass: boolean;

  /** `<provider>/<model>` of the routed model, once `setup` chose it; the meter's subject. */
  model?: string;

  /** The tokens of the steps this loop finished so far (`onStepFinish`); what the loop meters when it ends. */
  spent?: { inputTokens: number; outputTokens: number };

  /**
   * The first error a stream reported (`streamText`'s `onError`): the provider's own error, which the stream's
   * promises replace with `NoOutputGeneratedError`, so the failed run stores the provider's refusal.
   */
  streamError?: unknown;
}

/** The parts of a settled model call the runtime stores. */
interface Settled {
  readonly messages: readonly ModelMessage[];
  readonly steps: readonly {
    readonly finishReason: string;
    // The AI SDK reports a token count it lacks as `undefined`, not as a missing key.
    readonly usage: {
      readonly inputTokens: number | undefined;
      readonly outputTokens: number | undefined;
    };
  }[];
  readonly text: string;
}

/** What a run keeps in this process about the surface that opened its turn. */
interface ClientSession {
  /** The surface the `client_tool` parts go to. */
  readonly surface: SurfaceDescriptor;

  /** The client tools it was offered. */
  readonly tools: readonly ClientToolRow[];

  /** Receives each `client_tool` part. */
  readonly emit: ((part: ClientToolPart) => void) | undefined;

  /** How long to wait for an answer. */
  readonly timeoutMs: number;

  /** The session's bypass switch, for the calls after an answer. */
  readonly bypass: boolean;
}

/** The human a principal acts for: the end of its on-behalf-of chain. */
function humanOf(actor: Actor): Actor {
  let link = actor;
  while (link.onBehalfOf !== undefined) link = link.onBehalfOf;
  return link;
}

/** JSON with object keys sorted, so equal inputs hash equally. */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, inner: unknown) =>
    inner !== null && typeof inner === "object" && !Array.isArray(inner)
      ? // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
        Object.fromEntries(Object.entries(inner).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : inner,
  );
}

/** The SHA-256 of `value`'s canonical JSON, hex. */
async function hashOf(value: unknown): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(canonical(value) ?? "null"),
  );
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** `<provider>/<model>` of a routed model. */
function modelLabel(model: Exclude<LanguageModel, string>): string {
  return `${model.provider}/${model.modelId}`;
}

/**
 * `messages` with the text of the last assistant message replaced by `text` (a guardrail's redaction).
 * shortcut: only the final answer is redacted; text the model wrote beside earlier tool calls is stored as written.
 * Redact those too when a layer needs it.
 */
function withAnswer(messages: readonly ModelMessage[], text: string): ModelMessage[] {
  let last = -1;
  for (const [index, message] of messages.entries()) if (message.role === "assistant") last = index;
  return messages.map((message, index) => {
    if (index !== last || message.role !== "assistant") return message;
    if (typeof message.content === "string") return { ...message, content: text };
    const first = message.content.findIndex((part) => part.type === "text");
    const content = message.content.flatMap<Exclude<AssistantContent, string>[number]>(
      (part, at) => (part.type !== "text" ? [part] : at === first ? [{ ...part, text }] : []),
    );
    return { ...message, content };
  });
}

/** `messages` without the tool result of `toolCallId`, dropping a tool message left empty. */
function withoutResult(messages: readonly ModelMessage[], toolCallId: string): ModelMessage[] {
  const kept: ModelMessage[] = [];
  for (const message of messages) {
    if (message.role !== "tool") {
      kept.push(message);
      continue;
    }
    const content = message.content.filter(
      (part) => !(part.type === "tool-result" && part.toolCallId === toolCallId),
    );
    if (content.length > 0) kept.push({ ...message, content });
  }
  return kept;
}

/**
 * The UI chunks of a streamed loop as the reply holds them: the parked approval call's placeholder output becomes the
 * `tool-approval-request` chunk carrying our approval id, and a parked client call's placeholder is dropped (the
 * surface answers it).
 */
function parkedChunks(state: LoopState): TransformStream<UIMessageChunk, UIMessageChunk> {
  return new TransformStream<UIMessageChunk, UIMessageChunk>({
    transform: (chunk, controller) => {
      // `execute` sets the parked call before its output chunk is made, so the state is current here.
      if (chunk.type === "tool-output-available" && chunk.toolCallId === state.paused?.toolCallId)
        controller.enqueue({
          type: "tool-approval-request",
          approvalId: state.paused.approvalId,
          toolCallId: chunk.toolCallId,
        });
      else if (
        chunk.type !== "tool-output-available" ||
        chunk.toolCallId !== state.client?.toolCallId
      )
        controller.enqueue(chunk);
    },
  });
}

/** The code a failed reply's error chunk names: a refusal's code, else `error`; never the error's text. */
const codeOf = (error: unknown): string =>
  typeof error === "object" &&
  error !== null &&
  typeof (error as { code?: unknown }).code === "string"
    ? (error as { code: string }).code
    : "error";

/**
 * The UI chunks of a streamed loop when a guardrail layer checks the answer: text and reasoning deltas are held, since
 * the layers see only the settled text, and the reply's guarded text is sent as one text part once the run settles,
 * before the `finish` chunk. Tool and approval chunks still pass at once. A blocked or failed reply is one `error`
 * chunk naming its code.
 */
function guardedChunks(
  textId: string,
  reply: Promise<AgentReply>,
): TransformStream<UIMessageChunk, UIMessageChunk> {
  let finish: UIMessageChunk | undefined;
  return new TransformStream<UIMessageChunk, UIMessageChunk>({
    transform: (chunk, controller) => {
      if (chunk.type.startsWith("text-") || chunk.type.startsWith("reasoning-")) return;
      if (chunk.type === "finish") finish = chunk;
      else controller.enqueue(chunk);
    },
    flush: async (controller) => {
      try {
        const { text } = await reply;
        if (text !== "") {
          controller.enqueue({ type: "text-start", id: textId });
          controller.enqueue({ type: "text-delta", id: textId, delta: text });
          controller.enqueue({ type: "text-end", id: textId });
        }
      } catch (error) {
        controller.enqueue({ type: "error", errorText: codeOf(error) });
      }
      if (finish !== undefined) controller.enqueue(finish);
    },
  });
}

/**
 * Runs agents: prompts, streams and queued runs, with their tools, approvals and records.
 *
 * @example
 * const runtime = new AgentRuntime(conversations, runs, dispatcher, models, instructions, queue, clock, meter, discovery);
 * const reply = await runtime.prompt(definition, "Summarise the matter", { actor });
 */
export class AgentRuntime extends Service {
  private readonly conversations: ConversationStore;

  private readonly runs: RunStore;

  private readonly dispatcher: ToolDispatcher;

  private readonly models: AgentModels;

  private readonly instructions: InstructionSource;

  private readonly agentQueue: AgentQueue;

  private readonly clock: Clock;

  private readonly meter: AiMeter;

  private readonly discovery: DiscoveryService;

  private readonly logger: Logger | undefined;

  /** The surface session of each run that has one, by run id. */
  private readonly sessions = new Map<string, ClientSession>();

  /** The timer of each run parked on a client tool call, by run id. */
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();

  /**
   * @param conversations - where conversations and their (sealed) messages live.
   * @param runs - where runs, steps, tool calls and approvals live.
   * @param dispatcher - lists tools and dispatches tool calls through the action pipeline.
   * @param models - routes a run to its model.
   * @param instructions - the agents' published instructions.
   * @param agentQueue - hands queued runs to a worker.
   * @param clock - the current time.
   * @param meter - meters each loop's spent tokens (`ai.tokens`), on every exit.
   * @param discovery - lists the bound `GuardrailLayer`s that check every prompt and answer.
   * @param logger - where a failed meter write is logged; when unbound, the failure is dropped silently.
   */
  constructor(
    conversations: ConversationStore,
    runs: RunStore,
    dispatcher: ToolDispatcher,
    models: AgentModels,
    instructions: InstructionSource,
    agentQueue: AgentQueue,
    clock: Clock,
    meter: AiMeter,
    discovery: DiscoveryService,
    logger?: Logger,
  ) {
    super();
    this.conversations = conversations;
    this.runs = runs;
    this.dispatcher = dispatcher;
    this.models = models;
    this.instructions = instructions;
    this.agentQueue = agentQueue;
    this.clock = clock;
    this.meter = meter;
    this.discovery = discovery;
    this.logger = logger;
  }

  /**
   * Runs `text` for `agent` to an answer, or to the first parked approval.
   *
   * @throws NotFoundError when `call.conversationId` names no visible conversation.
   * @throws ForbiddenError when it belongs to another principal or agent.
   */
  async prompt(agent: AgentDefinition, text: string, call: PromptCall): Promise<AgentReply> {
    const run = await this.begin(agent, text, call, RunStatus.Running);
    this.attach(run.id, call);
    return this.loop(agent, run, call.locale, call.abortSignal, call.bypass === true);
  }

  /**
   * Runs `text` for `agent`, streaming the model's text and its UI message chunks (message id: the run id); `reply`
   * settles as `prompt` does. With a guardrail layer bound, `uiStream` holds the text until the layers passed it
   * (`guarded`); `textStream` is never guarded.
   */
  async stream(agent: AgentDefinition, text: string, call: PromptCall): Promise<AgentStream> {
    const run = await this.begin(agent, text, call, RunStatus.Running);
    this.attach(run.id, call);
    const state: LoopState = { paused: undefined, client: undefined, bypass: call.bypass === true };
    const result = streamText({
      ...(await this.setup(agent, run, state, call.locale)),
      ...(call.abortSignal === undefined ? {} : { abortSignal: call.abortSignal }),
      onError: ({ error }) => {
        state.streamError ??= error;
      },
    });
    const reply = (async () => {
      try {
        const [response, steps, finalText] = await Promise.all([
          result.response,
          result.steps,
          result.text,
        ]);
        return await this.settle(
          run,
          { messages: response.messages, steps, text: finalText },
          state,
        );
      } catch (error) {
        await this.fail(run, state.streamError ?? error);
        throw error;
      } finally {
        // Every exit, an abort or a failure included: the finished steps' tokens were spent.
        await this.meterSpent(run, state);
      }
    })();
    // A host that serves only `uiStream` may never await `reply`: an abort or failure must not surface unhandled.
    reply.catch(() => undefined);
    // a person never sees text an output guardrail would have redacted or blocked (STA-2608, G1b)
    const guarded = this.discovery.getAll(GuardrailLayer).length > 0;
    const uiStream = createUIMessageStream({
      execute: ({ writer }) => {
        const live = result
          .toUIMessageStream({ generateMessageId: () => run.id })
          .pipeThrough(parkedChunks(state));
        writer.merge(guarded ? live.pipeThrough(guardedChunks(`${run.id}-text`, reply)) : live);
      },
    });
    return {
      runId: run.id,
      conversationId: run.conversationId,
      textStream: result.textStream,
      uiStream,
      guarded,
      reply,
    };
  }

  /** Stores `text` as a queued run of `agent` and hands it to the queue. */
  async queue(agent: AgentDefinition, text: string, call: PromptCall): Promise<QueuedRun> {
    const run = await this.begin(agent, text, call, RunStatus.Queued);
    await this.agentQueue.enqueue(run.id, agent.key);
    return { runId: run.id, conversationId: run.conversationId };
  }

  /**
   * Runs the queued run `runId` (in the worker the queue delivered it to).
   *
   * @throws NotFoundError when the run is not visible; RangeError when it is not queued or its agent is not declared.
   */
  async runQueued(runId: string, locale?: string, abortSignal?: AbortSignal): Promise<AgentReply> {
    const run = await this.stored(runId);
    if (run.status !== RunStatus.Queued)
      throw new RangeError(`Run ${runId} is ${run.status}, not queued`);
    await this.runs.update(run.id, { status: RunStatus.Running });
    return this.loop(this.agentOf(run), { ...run, status: RunStatus.Running }, locale, abortSignal);
  }

  /**
   * Continues the run `runId` parked on `decision.approvalId`: a grant dispatches the parked call again with the
   * approval id (the gate re-checks it), a denial tells the model the call was not executed; then the loop goes on.
   *
   * @throws NotFoundError when the run is not visible; RangeError when it is not parked on that approval.
   */
  async resume(
    runId: string,
    decision: ResumeDecision,
    abortSignal?: AbortSignal,
    locale?: string,
  ): Promise<AgentReply> {
    const run = await this.stored(runId);
    const { pending } = run;
    if (run.status !== RunStatus.WaitingApproval || pending?.approvalId !== decision.approvalId)
      throw new RangeError(`Run ${runId} is not parked on approval ${decision.approvalId}`);
    const agent = this.agentOf(run);
    const parked = (await this.runs.approvals(run.id)).find(
      (approval) => approval.approvalId === pending.approvalId,
    );
    await this.runs.recordApproval({
      approvalId: pending.approvalId,
      runId: run.id,
      toolCallId: pending.toolCallId,
      tool: parked?.tool ?? "",
      status: decision.granted ? RunApprovalStatus.Granted : RunApprovalStatus.Denied,
      at: this.clock.now(),
    });
    const history = await this.conversations.messages(run.conversationId);
    const callPart = history
      .flatMap((message) =>
        message.role === "assistant" && Array.isArray(message.content) ? message.content : [],
      )
      .find((part) => part.type === "tool-call" && part.toolCallId === pending.toolCallId);
    if (callPart === undefined || callPart.type !== "tool-call")
      throw new RangeError(`Run ${runId} has no stored tool call ${pending.toolCallId}`);
    const offered = decision.granted
      ? (await this.dispatcher.tools(agent.tools, this.listingOf(run))).find(
          (candidate) => candidate.name === callPart.toolName,
        )
      : undefined;
    const bypass = decision.bypass === true;
    const state: LoopState = { paused: undefined, client: undefined, bypass };
    const output =
      offered === undefined
        ? {
            type: "execution-denied" as const,
            reason: decision.granted ? "tool_not_offered" : "approval_denied",
          }
        : {
            type: "json" as const,
            value: (await this.called(
              run,
              offered,
              callPart.input,
              pending.toolCallId,
              state,
              decision.approvalId,
            )) as never,
          };
    await this.conversations.append(run.conversationId, run.id, [
      {
        role: "tool",
        content: [
          {
            type: "tool-result",
            toolCallId: pending.toolCallId,
            toolName: callPart.toolName,
            output,
          },
        ],
      },
    ]);
    if (state.paused !== undefined) {
      await this.runs.update(run.id, {
        status: RunStatus.WaitingApproval,
        pending: { approvalId: state.paused.approvalId, toolCallId: state.paused.toolCallId },
      });
      return {
        runId: run.id,
        conversationId: run.conversationId,
        status: RunStatus.WaitingApproval,
        text: "",
        pending: state.paused,
      };
    }
    await this.runs.update(run.id, { status: RunStatus.Running, pending: null });
    return this.loop(agent, { ...run, status: RunStatus.Running }, locale, abortSignal, bypass);
  }

  /**
   * Continues the run `runId` parked on a client tool call with the surface's answer: its result when it is valid, the
   * refusal it sent, or `client_result_invalid` when the result breaks the client tool result schema; then the loop
   * goes on. The result reports only what the screen did; the model never takes it as data about records.
   *
   * @throws NotFoundError when the run is not visible.
   * @throws ClientToolNotPendingError when the run is not waiting on `answer.toolCallId` (unknown, answered or expired).
   */
  async resolveClientTool(
    runId: string,
    answer: ClientToolAnswer,
    abortSignal?: AbortSignal,
    locale?: string,
  ): Promise<AgentReply> {
    const run = await this.stored(runId);
    const pending = this.clientPendingOf(run, answer.toolCallId);
    const parsed = CLIENT_TOOL_RESULT_SCHEMA.safeParse(answer.result);
    const refusal = answer.refusal ?? (parsed.success ? undefined : "client_result_invalid");
    return this.finishClient(
      run,
      pending,
      refusal === undefined ? parsed.data : { refused: refusal },
      refusal,
      abortSignal,
      locale,
    );
  }

  /**
   * Ends the wait on a client tool call: the loop goes on with the refusal `client_unavailable`, which the model sees as
   * a tool error. Called by the timer, or by a sweep of runs past their stored `expiresAt`.
   *
   * @throws NotFoundError when the run is not visible.
   * @throws ClientToolNotPendingError when the run is not waiting on `toolCallId` (it was answered meanwhile).
   */
  async expireClientTool(
    runId: string,
    toolCallId: string,
    abortSignal?: AbortSignal,
    locale?: string,
  ): Promise<AgentReply> {
    const run = await this.stored(runId);
    const pending = this.clientPendingOf(run, toolCallId);
    return this.finishClient(
      run,
      pending,
      { refused: "client_unavailable" },
      "client_unavailable",
      abortSignal,
      locale,
    );
  }

  /** Opens or continues the conversation, starts the run in `status` and stores the prompt. */
  private async begin(
    agent: AgentDefinition,
    text: string,
    call: PromptCall,
    status: RunStatus,
  ): Promise<RunRecord> {
    // Before anything is stored: a blocked prompt opens no conversation and no run.
    const prompt = await this.guarded(text, "input");
    const human = humanOf(call.actor);
    let conversationId = call.conversationId;
    if (conversationId === undefined) {
      const opened = await this.conversations.open({
        agent: agent.key,
        principalId: human.id,
        ...(call.scope === undefined ? {} : { scopeId: call.scope.id }),
        ...(call.record === undefined ? {} : { record: call.record }),
      });
      conversationId = opened.id;
    } else {
      const found = await this.conversations.get(conversationId);
      if (found === undefined) throw NotFoundError.create();
      if (found.principalId !== human.id || found.agent !== agent.key)
        throw ForbiddenError.create();
    }
    const run = await this.runs.create({
      conversationId,
      agent: agent.key,
      actor: call.actor,
      ...(call.scope === undefined ? {} : { scope: call.scope }),
      ...(call.record === undefined ? {} : { record: call.record }),
      status,
    });
    await this.conversations.append(conversationId, run.id, [{ role: "user", content: prompt }]);
    return run;
  }

  /** The settings of one model call: the routed model, the instructions, the stored messages and the tools. */
  private async setup(agent: AgentDefinition, run: RunRecord, state: LoopState, locale?: string) {
    const [model, instructions, messages, offered] = await Promise.all([
      this.models.model(agent.task, run.actor),
      this.instructions.instructions(agent.key, locale),
      this.conversations.messages(run.conversationId),
      this.dispatcher.tools(agent.tools, this.listingOf(run)),
    ]);
    // A server tool wins a name clash; gen refuses a clash inside the client table (`client_tool_collision`).
    const tools: ToolSet = Object.fromEntries([
      ...(this.sessions.get(run.id)?.tools ?? []).map((row) => [
        row.name,
        tool({
          description: `Changes only the user's screen: ${row.key}`,
          inputSchema: jsonSchema(row.inputSchema as never),
          execute: (input: unknown, { toolCallId }: { toolCallId: string }) =>
            this.clientCalled(run, row, input, toolCallId, state),
        }),
      ]),
      ...offered.map((each) => [
        each.name,
        tool({
          ...(each.description === undefined ? {} : { description: each.description }),
          inputSchema: jsonSchema(each.inputSchema as never),
          execute: (input: unknown, { toolCallId }: { toolCallId: string }) =>
            this.called(run, each, input, toolCallId, state),
        }),
      ]),
    ]);
    state.model = modelLabel(model);
    return {
      model,
      instructions,
      messages: [...messages],
      tools,
      stopWhen: [
        stepCountIs(agent.maxSteps),
        () => state.paused !== undefined || state.client !== undefined,
      ],
      // Adds up each finished step's tokens as it finishes, so a loop that fails later still meters them.
      onStepFinish: (step: {
        readonly usage: {
          readonly inputTokens: number | undefined;
          readonly outputTokens: number | undefined;
        };
      }) => {
        const spent = (state.spent ??= { inputTokens: 0, outputTokens: 0 });
        spent.inputTokens += step.usage.inputTokens ?? 0;
        spent.outputTokens += step.usage.outputTokens ?? 0;
      },
    };
  }

  /** Runs the model loop of `run` to its end and settles it. */
  private async loop(
    agent: AgentDefinition,
    run: RunRecord,
    locale: string | undefined,
    abortSignal: AbortSignal | undefined,
    bypass = false,
  ): Promise<AgentReply> {
    const state: LoopState = { paused: undefined, client: undefined, bypass };
    try {
      const result = await generateText({
        ...(await this.setup(agent, run, state, locale)),
        ...(abortSignal === undefined ? {} : { abortSignal }),
      });
      return await this.settle(
        run,
        { messages: result.response.messages, steps: result.steps, text: result.text },
        state,
      );
    } catch (error) {
      await this.fail(run, error);
      throw error;
    } finally {
      // Every exit, a provider error, a tool error or an abort included: the finished steps' tokens were spent.
      await this.meterSpent(run, state);
    }
  }

  /**
   * Meters the tokens `state` spent, once per loop; a failed write is logged and never thrown, so it neither hides
   * the loop's own error nor fails a settled run.
   */
  private async meterSpent(run: RunRecord, state: LoopState): Promise<void> {
    const { spent } = state;
    if (spent === undefined) return;
    try {
      await this.meter.tokens(spent, {
        reference: run.id,
        model: state.model ?? "unknown",
        ...(run.scope === undefined ? {} : { scopeId: run.scope.id }),
        actor: run.actor,
      });
    } catch (error) {
      this.logger?.error(AI_METER_FAILED, {
        runId: run.id,
        model: state.model ?? "unknown",
        inputTokens: spent.inputTokens,
        outputTokens: spent.outputTokens,
        cause: error,
      });
    }
  }

  /**
   * Records one client tool call and parks the loop on it: the surface runs it, so nothing is dispatched here. The model
   * sees that the call waits; the loop stops after this step.
   */
  private async clientCalled(
    run: RunRecord,
    row: ClientToolRow,
    input: unknown,
    toolCallId: string,
    state: LoopState,
  ): Promise<unknown> {
    await this.runs.recordToolCall({
      runId: run.id,
      toolCallId,
      tool: row.key,
      inputHash: await hashOf(input),
      outcome: ToolCallOutcome.ClientTool,
      at: this.clock.now(),
    });
    // shortcut: a run parks on its first client call; a second one in the same step is told it waits and is never
    // answered. Park one at a time until a surface needs parallel client tools.
    state.client ??= { toolCallId, row, input };
    return { waiting: "client_tool" };
  }

  /**
   * Dispatches one tool call and records it; answers what the model sees: the output, a refusal, a draft, or that
   * the call waits for an approval (and the loop stops after this step).
   */
  private async called(
    run: RunRecord,
    offered: AgentTool,
    input: unknown,
    toolCallId: string,
    state: LoopState,
    approvalId?: string,
  ): Promise<unknown> {
    const result = await this.dispatcher.call(offered, input, {
      actor: run.actor,
      ...(run.scope === undefined ? {} : { scope: run.scope }),
      ...(run.record === undefined ? {} : { record: run.record }),
      runId: run.id,
      toolCallId,
      idempotencyKey: `${run.id}:${toolCallId}`,
      ...(approvalId === undefined ? {} : { approvalId }),
      ...(state.bypass ? { bypass: true } : {}),
    });
    const at = this.clock.now();
    await this.runs.recordToolCall({
      runId: run.id,
      toolCallId,
      tool: offered.action,
      inputHash: await hashOf(input),
      outcome: result.outcome,
      ...(result.outcome === ToolCallOutcome.Refused ? { code: result.code } : {}),
      ...(result.outcome === ToolCallOutcome.ApprovalRequired
        ? { approvalId: result.approvalId }
        : {}),
      at,
    });
    switch (result.outcome) {
      case ToolCallOutcome.Ok: {
        return result.output;
      }
      case ToolCallOutcome.Refused: {
        return { refused: result.code };
      }
      case ToolCallOutcome.Proposed: {
        return { proposed: result.draft };
      }
      case ToolCallOutcome.ApprovalRequired: {
        await this.runs.recordApproval({
          approvalId: result.approvalId,
          runId: run.id,
          toolCallId,
          tool: offered.action,
          status: RunApprovalStatus.Pending,
          at,
        });
        // shortcut: a run parks on its first parked call; a second one in the same step stays pending in the run's
        // approvals and the model is told it waits. Resume one at a time when products ask for batch approvals.
        state.paused ??= { approvalId: result.approvalId, toolCallId, tool: offered.action };
        return { waiting: "approval_required" };
      }
    }
  }

  /** Stores the model's messages and steps, and parks or completes the run. */
  private async settle(run: RunRecord, settled: Settled, state: LoopState): Promise<AgentReply> {
    const stored = await this.stored(run.id);
    // The tokens are metered by the loop's `finally` (`meterSpent`), whatever the guardrails say.
    const answer = settled.text === "" ? "" : await this.guarded(settled.text, "output");
    const parkedCall = state.paused?.toolCallId ?? state.client?.toolCallId;
    const kept =
      parkedCall === undefined ? settled.messages : withoutResult(settled.messages, parkedCall);
    const messages = answer === settled.text ? kept : withAnswer(kept, answer);
    await this.conversations.append(run.conversationId, run.id, messages);
    for (const [offset, step] of settled.steps.entries())
      await this.runs.recordStep({
        runId: run.id,
        index: stored.steps + offset,
        finishReason: step.finishReason,
        inputTokens: step.usage.inputTokens ?? 0,
        outputTokens: step.usage.outputTokens ?? 0,
      });
    const steps = stored.steps + settled.steps.length;
    const base = { runId: run.id, conversationId: run.conversationId, text: answer };
    if (state.paused !== undefined) {
      await this.runs.update(run.id, {
        status: RunStatus.WaitingApproval,
        pending: { approvalId: state.paused.approvalId, toolCallId: state.paused.toolCallId },
        steps,
      });
      return { ...base, status: RunStatus.WaitingApproval, pending: state.paused };
    }
    const session = this.sessions.get(run.id);
    if (state.client !== undefined && session !== undefined) {
      const clientPending: ClientToolPending = {
        toolCallId: state.client.toolCallId,
        surfaceId: session.surface.id,
        tool: state.client.row.key,
        expiresAt: new Date(this.clock.now().getTime() + session.timeoutMs),
      };
      await this.runs.update(run.id, {
        status: RunStatus.WaitingClientTool,
        clientPending,
        steps,
      });
      // Only after the park is stored: an answer that comes back at once finds the run waiting.
      this.announce(run.id, session, clientPending, state.client.input);
      return { ...base, status: RunStatus.WaitingClientTool, clientPending };
    }
    this.release(run.id);
    await this.runs.update(run.id, {
      status: RunStatus.Completed,
      pending: null,
      steps,
      finishedAt: this.clock.now(),
    });
    return { ...base, status: RunStatus.Completed };
  }

  /**
   * `text` after every bound guardrail layer at `stage`: the text to store and send on.
   *
   * @throws GuardrailBlockedError when a layer blocks it.
   */
  private async guarded(text: string, stage: "input" | "output"): Promise<string> {
    const result = await runGuardrails(this.discovery.getAll(GuardrailLayer), text, stage);
    if (!result.pass)
      throw GuardrailBlockedError.create({
        guardrail: result.guardrail,
        stage,
        reason: result.reason,
      });
    return result.text;
  }

  /** Marks `run` failed with the error's code (a refusal's), the provider's `ModelRefusal`, or `error`. */
  private async fail(run: RunRecord, error: unknown): Promise<void> {
    this.release(run.id);
    const code =
      typeof error === "object" &&
      error !== null &&
      typeof (error as { code?: unknown }).code === "string"
        ? (error as { code: string }).code
        : (modelRefusalOf(error) ?? "error");
    await this.runs.update(run.id, {
      status: RunStatus.Failed,
      errorCode: code,
      finishedAt: this.clock.now(),
    });
  }

  /**
   * The stored run `runId`.
   *
   * @throws NotFoundError when it is not visible.
   */
  private async stored(runId: string): Promise<RunRecord> {
    const run = await this.runs.get(runId);
    if (run === undefined) throw NotFoundError.create();
    return run;
  }

  /**
   * The declared agent of `run`.
   *
   * @throws RangeError when no agent with its key is declared in this process.
   */
  private agentOf(run: RunRecord): AgentDefinition {
    const agent = AGENT_REGISTRY.get(run.agent);
    if (agent === undefined)
      throw new RangeError(
        `No agent "${run.agent}" is declared here: import its class in the worker`,
      );
    return agent;
  }

  /** Keeps what the call says about its surface, when it was offered client tools. */
  private attach(runId: string, call: PromptCall): void {
    if (
      call.surface === undefined ||
      call.clientTools === undefined ||
      call.clientTools.length === 0
    )
      return;
    this.sessions.set(runId, {
      surface: call.surface,
      tools: call.clientTools,
      emit: call.onClientTool,
      timeoutMs: call.clientToolTimeoutMs ?? CLIENT_TOOL_TIMEOUT_MS,
      bypass: call.bypass === true,
    });
  }

  /** Sends the `client_tool` part to the session's surface and arms the timer that ends the wait. */
  private announce(
    runId: string,
    session: ClientSession,
    pending: ClientToolPending,
    input: unknown,
  ): void {
    session.emit?.({
      type: "client_tool",
      runId,
      toolCallId: pending.toolCallId,
      surfaceId: pending.surfaceId,
      tool: pending.tool,
      input: input as Json,
      expiresAt: pending.expiresAt.toISOString(),
    });
    const timer = setTimeout(() => {
      // A late timer finds the run answered or gone: that is not an error.
      this.expireClientTool(runId, pending.toolCallId).catch(() => undefined);
    }, session.timeoutMs);
    (timer as { unref?: () => void }).unref?.();
    this.timers.set(runId, timer);
  }

  /** Forgets the surface session and the timer of `runId`. */
  private release(runId: string): void {
    clearTimeout(this.timers.get(runId));
    this.timers.delete(runId);
    this.sessions.delete(runId);
  }

  /**
   * The client tool call `run` is parked on.
   *
   * @throws ClientToolNotPendingError when it is not waiting on `toolCallId`.
   */
  private clientPendingOf(run: RunRecord, toolCallId: string): ClientToolPending {
    const { clientPending } = run;
    if (
      run.status !== RunStatus.WaitingClientTool ||
      clientPending === undefined ||
      clientPending.toolCallId !== toolCallId
    )
      throw ClientToolNotPendingError.create({ toolCallId });
    return clientPending;
  }

  /** Stores the answer to the parked client tool call as its tool result and goes on with the loop. */
  private async finishClient(
    run: RunRecord,
    pending: ClientToolPending,
    output: unknown,
    refusal: string | undefined,
    abortSignal: AbortSignal | undefined,
    locale: string | undefined,
  ): Promise<AgentReply> {
    // Before anything else: a second answer, or the timer after an answer, finds nothing to resume.
    clearTimeout(this.timers.get(run.id));
    this.timers.delete(run.id);
    const agent = this.agentOf(run);
    const history = await this.conversations.messages(run.conversationId);
    const callPart = history
      .flatMap((message) =>
        message.role === "assistant" && Array.isArray(message.content) ? message.content : [],
      )
      .find((part) => part.type === "tool-call" && part.toolCallId === pending.toolCallId);
    if (callPart === undefined || callPart.type !== "tool-call")
      throw new RangeError(`Run ${run.id} has no stored tool call ${pending.toolCallId}`);
    await this.runs.recordToolCall({
      runId: run.id,
      toolCallId: pending.toolCallId,
      tool: pending.tool,
      inputHash: await hashOf(callPart.input),
      outcome: refusal === undefined ? ToolCallOutcome.Ok : ToolCallOutcome.Refused,
      ...(refusal === undefined ? {} : { code: refusal }),
      at: this.clock.now(),
    });
    await this.conversations.append(run.conversationId, run.id, [
      {
        role: "tool",
        content: [
          {
            type: "tool-result",
            toolCallId: pending.toolCallId,
            toolName: callPart.toolName,
            output: { type: "json", value: output as never },
          },
        ],
      },
    ]);
    await this.runs.update(run.id, { status: RunStatus.Running, clientPending: null });
    return this.loop(
      agent,
      { ...run, status: RunStatus.Running },
      locale,
      abortSignal,
      this.sessions.get(run.id)?.bypass ?? false,
    );
  }

  /** The tool listing of `run`: its stored principal, scope and record. */
  private listingOf(run: RunRecord) {
    return {
      actor: run.actor,
      ...(run.scope === undefined ? {} : { scope: run.scope }),
      ...(run.record === undefined ? {} : { record: run.record }),
    };
  }
}
