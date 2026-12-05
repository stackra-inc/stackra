/**
 * Stackra file contract:
 * Purpose: `createAssistantServer(options)`, the server half of the assistant kit on `AgentRuntime`: it accepts a
 *          socket (or an SSE stream), signs the person in (the session cookie from an allowed origin, or a single-use
 *          ticket in the first `hello`), opens or resumes the thread, answers `ready`, `history` and the replay after
 *          `seq`, then runs each `send` as an `AgentRuntime.stream` and encodes its UI message chunks into the thread's
 *          envelope (store, then broadcast, one `seq` per thread across runs), ending each run with a `state`.
 *          Every write is rate limited and size capped; `stop` aborts the running answer; a repeated `clientId` is
 *          dropped; one run at a time per thread (`busy`). A run that parks on an approval ends with its bound
 *          decision in the `state`; a `decide` (or `decide` from another press source) goes through the decision
 *          service, and an accepted press resumes the run with `AgentRuntime.resume`. Each run's chunks pass the
 *          output checks (foreign ids, special words, hidden reasoning), the answer-document check (references
 *          resolved from the run's tool outputs, record ids made handles, `checkAnswer` through the bound
 *          `AnswerValidator`, refused when none is bound), the `ask_user` limits and the scope line. Before any model
 *          call a turn passes the topic checks (`planTurn`: a fixed answer, a refused topic, a hand-off to the
 *          `HandoffTarget`) and the page-context re-check (`resolvePageContext`). Decisions, writes after an approval
 *          and hand-offs go to the bound `AuditSink` as ids and counts. `publicConfig` answers a caller's public
 *          configuration with the dictation rules decided from the host's speech policy. `upload` checks and keeps an
 *          attachment in the bound `FileStore` (`acceptAttachment`) for the caller's person and scope; a `send` may
 *          name only files the store holds for its sender, read back from the store (`describe`), and they reach the
 *          model as `store:` links.
 * Boundary: no second turn loop: the runtime streams, parks and stores (ADR 0538 decision 28). The entry is light: it
 *           imports no `database`, `model` or `ui`. A thread is a conversation: its id is the conversation id, its
 *           owner the conversation's principal. Nothing here logs message text, a ticket or a secret. Running runs,
 *           live connections and SSE streams live in this process: a thread is served by one process at a time.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11, 12, 13 and 28, amendment of 2026-12-05); ADR 0100 (decisions 4 and 9).
 */
import type { Actor, Json } from "@stackra/contracts";
import { Enum } from "@stackra/contracts";

import type { UIMessageChunk } from "ai";

import type { AssistantConfig } from "#contracts/config/assistant-config.type";
import { ATTACHMENT_MEDIA_TYPES } from "#contracts/constants/attachment-media-types.constant";
import { RunStatus } from "#contracts/enums/run-status.enum";
import type { PageContextV1 } from "#contracts/page-context/page-context-v1.type";
import type { AssistantAuditEvent } from "#contracts/types/assistant-audit-event.type";
import { acceptAttachment } from "#core/functions/accept-attachment.function";
import { publicConfigFor } from "#core/functions/public-config-for.function";
import { resolvePageContext } from "#core/functions/resolve-page-context.function";
import type { AgentReply } from "#core/types/agent-reply.type";
import { ASSISTANT_CLIENT_MESSAGE_SCHEMA } from "#contracts/wire/assistant-client-message-schema.constant";
import type { AssistantClientMessage } from "#contracts/wire/assistant-client-message.type";
import type { AttachmentRef } from "#contracts/wire/attachment-ref.type";
import type { AssistantEnvelope } from "#contracts/wire/assistant-envelope.type";
import { AssistantRefusal } from "#contracts/wire/assistant-refusal.enum";
import { ASSISTANT_WIRE_LIMITS } from "#contracts/wire/assistant-wire-limits.constant";
import type { AssistantServerMessage } from "#contracts/wire/assistant-server-message.type";
import { ASSISTANT_SERVER_LIMITS } from "#server/constants/assistant-server-limits.constant";
import { askLimitStep } from "#server/functions/ask-limit-step.function";
import { attachmentsLine } from "#server/functions/attachments-line.function";
import { blocksStep } from "#server/functions/blocks-step.function";
import { createRecordHandles } from "#server/functions/create-record-handles.function";
import { createDecisionService } from "#server/functions/create-decision-service.function";
import { createThreadHub } from "#server/functions/create-thread-hub.function";
import { createTicketSigner } from "#server/functions/create-ticket-signer.function";
import { encodeRun } from "#server/functions/encode-run.function";
import { historyOf } from "#server/functions/history-of.function";
import { neutralTurnText } from "#server/functions/neutral-turn-text.function";
import { pageContextLine } from "#server/functions/page-context-line.function";
import { planTurn } from "#server/functions/plan-turn.function";
import { scopeOf } from "#server/functions/scope-of.function";
import { scopeStep } from "#server/functions/scope-step.function";
import { speechMinorOf } from "#server/functions/speech-minor-of.function";
import { withoutTurnLines } from "#server/functions/without-turn-lines.function";
import { outputCheckStep } from "#server/functions/output-check-step.function";
import { replyChunks } from "#server/functions/reply-chunks.function";
import type { AssistantCaller } from "#server/types/assistant-caller.type";
import type { AssistantConnection } from "#server/types/assistant-connection.type";
import type { AssistantHandshake } from "#server/types/assistant-handshake.type";
import type { AssistantServer } from "#server/types/assistant-server.type";
import type { AssistantServerOptions } from "#server/types/assistant-server-options.type";
import type { AssistantSocket } from "#server/types/assistant-socket.type";
import type { ChunkStep } from "#server/types/chunk-step.type";
import type { DecisionOutcome } from "#server/types/decision-outcome.type";
import type { DecisionPress } from "#server/types/decision-press.type";
import type { RecordHandles } from "#server/types/record-handles.type";
import type { TurnPlan } from "#server/types/turn-plan.type";

/** A message the server answers once the thread is open. */
type ThreadMessage = Exclude<AssistantClientMessage, { type: "hello" }>;

/** The run going on in a thread. */
interface ActiveRun {
  /** Aborts the model loop (`stop`). */
  readonly controller: AbortController;

  /** The `seq` the run's first message gets, so a `history` answer replays the run from its start. */
  firstSeq: number;
}

/** One connection's state. */
interface Session {
  /** The signed-in person, once known. */
  caller: AssistantCaller | undefined;

  /** The open thread. */
  threadId: string | undefined;

  /** Stops the live feed of the open thread. */
  unlisten: (() => void) | undefined;

  /** The last `seq` sent on this connection. */
  lastSent: number;

  /** Live messages held while the replay is written, `undefined` once live. */
  held: AssistantEnvelope[] | undefined;

  /** True once the socket closed. */
  isClosed: boolean;

  /** The SSE stream id, for `ready`; absent on a socket. */
  readonly streamId: string | undefined;

  /** The thread an SSE stream was opened (and its ticket redeemed) for; a `hello` for another is refused. */
  readonly boundThread: string | undefined;

  /** The socket. */
  readonly socket: AssistantSocket;

  /** What the host knew at the start. */
  readonly handshake: AssistantHandshake;

  /** The page the person is on, from the last `hello`; re-checked before each turn. */
  pageContext: PageContextV1 | undefined;

  /** The thread a ticket signed this connection in for; a later `hello` may not widen it. */
  ticketThread: string | undefined;

  /** When the caller was last re-checked (`revalidate`), in epoch milliseconds. */
  checkedAt: number;
}

/** The close code of each closing refusal. */
const CLOSE_CODES = new Map(
  Enum.values(AssistantRefusal).flatMap((code) => {
    const { closeCode }: { readonly closeCode?: number } = Enum.meta(AssistantRefusal, code);
    return closeCode === undefined ? [] : [[code, closeCode] as const];
  }),
);

/** The human a principal acts for: the end of its on-behalf-of chain. */
function humanOf(actor: Actor): Actor {
  let link = actor;
  while (link.onBehalfOf !== undefined) link = link.onBehalfOf;
  return link;
}

/** The UTF-8 size of `text`, counted only when its length leaves it in doubt. */
function bytesOf(text: string): number {
  return text.length * 3 <= ASSISTANT_SERVER_LIMITS.inboundBytes
    ? text.length
    : new TextEncoder().encode(text).length;
}

/** The message a write answers: its `clientId`, decision token or ask id. */
function refOf(message: ThreadMessage): string | undefined {
  if (message.type === "send") return message.clientId;
  if (message.type === "decide") return message.token;
  if (message.type === "reply") return message.askId;
  return undefined;
}

/** Writes `message` to the session's socket unless it closed. */
function write(session: Session, message: AssistantServerMessage): void {
  if (!session.isClosed) session.socket.send(JSON.stringify(message));
}

/** Sends a `refused` naming `ref`, without closing. */
function refuse(session: Session, code: AssistantRefusal, ref?: string): void {
  write(session, { type: "refused", code, ...(ref === undefined ? {} : { ref }) });
}

/** Sends the refusal, then closes with its close code. */
function refuseAndClose(session: Session, code: AssistantRefusal): void {
  refuse(session, code);
  const closeCode = CLOSE_CODES.get(code) ?? 4403;
  session.unlisten?.();
  session.unlisten = undefined;
  if (!session.isClosed) session.socket.close(closeCode, code);
  session.isClosed = true;
}

/** Writes the live messages and the replay in `seq` order, never twice. */
function deliver(session: Session, message: AssistantEnvelope): void {
  if (session.held !== undefined) {
    session.held.push(message);
    return;
  }
  if (message.seq <= session.lastSent) return;
  session.lastSent = message.seq;
  write(session, message);
}

/** The entry of `key` in `map`, made on first use and moved to the newest end; the oldest go past `cap`. */
function touch<V>(map: Map<string, V>, key: string, make: () => V, cap: number): V {
  const found = map.get(key);
  map.delete(key);
  const value = found ?? make();
  map.set(key, value);
  while (map.size > cap) map.delete(map.keys().next().value as string);
  return value;
}

/** The `FileStore` scope of a caller's files: its scope node, or `platform` for a platform caller. */
const fileScopeOf = (caller: AssistantCaller): string => caller.scope?.id ?? "platform";

/** True when the thread's scope node is the caller's (both absent for a platform caller). */
const sameScope = (threadScope: string | undefined, caller: AssistantCaller): boolean =>
  (threadScope ?? undefined) === caller.scope?.id;

/**
 * True when a cookie request comes from the app itself: an allowed `Origin`, or, for a same-origin `GET` (which
 * browsers send without `Origin`), `Sec-Fetch-Site: same-origin`. Never used for a write.
 */
function sameOrigin(
  request: Request,
  handshake: AssistantHandshake,
  origins: ReadonlySet<string>,
): boolean {
  if (handshake.origin !== undefined) return origins.has(handshake.origin);
  return request.method === "GET" && request.headers.get("sec-fetch-site") === "same-origin";
}

/** The SSE response for a refusal of the stream request. */
const refusal = (status: number): Response => new Response(null, { status });

/** A random id with `prefix`, for SSE streams. */
const randomId = (prefix: string): string =>
  `${prefix}${globalThis.crypto.randomUUID().replaceAll("-", "")}`;

/**
 * The assistant server.
 *
 * @example
 * const server = createAssistantServer({ config, agent, runtime, conversations, runs, threads, clock, rateLimits });
 * wss.on("connection", (ws, req) => {
 *   const connection = server.accept(ws, { caller: sessionOf(req), origin: req.headers.origin });
 *   ws.on("message", (data) => void connection.receive(String(data)));
 *   ws.on("close", () => connection.closed());
 * });
 */
export function createAssistantServer(options: AssistantServerOptions): AssistantServer {
  const { config, agent, runtime, conversations, threads, clock } = options;
  const hub = createThreadHub(threads);
  const tickets =
    options.tickets === undefined
      ? undefined
      : createTicketSigner(options.tickets, () => clock.now());
  const origins = new Set(options.origins ?? []);
  const active = new Map<string, ActiveRun>();
  const seen = new Map<string, string[]>();
  const asked = new Map<string, Set<string>>();
  const handles = new Map<string, RecordHandles>();
  const knownIds = new Map<string, Set<string>>();
  /** Each person's recent upload times (epoch milliseconds), for the in-process limit when no store is bound. */
  const uploads = new Map<string, number[]>();
  const streams = new Map<
    string,
    {
      readonly connection: AssistantConnection;
      readonly caller: AssistantCaller;
      readonly byTicket: boolean;
    }
  >();
  const cap = ASSISTANT_SERVER_LIMITS.threads;
  /** The caller's effective configuration (`configFor`), else the server's. */
  const confOf = (caller: AssistantCaller | undefined): AssistantConfig =>
    caller === undefined ? config : (options.configFor?.(caller) ?? config);
  const decisionService = createDecisionService({
    runs: options.runs,
    conversations,
    clock,
    configOf: (caller) => confOf(caller).server,
    policy: options.decisions,
    store: options.decisionStore,
  });

  /** Writes one audit entry when the configuration audits its kind; a failed write never fails the turn. */
  const audited = async (event: Omit<AssistantAuditEvent, "at">): Promise<void> => {
    if (options.audit === undefined || !config.server.audit.events.includes(event.kind)) return;
    await options.audit.record({ ...event, at: clock.now() }).catch(() => undefined);
  };

  /** Takes one token from each bucket that applies; false when one is empty. */
  const allowed = async (caller: AssistantCaller): Promise<boolean> => {
    const store = options.rateLimits;
    if (store === undefined) return true;
    const rate = confOf(caller).server.limits.rate;
    const perPersonPerMinute = rate.perPersonPerMinute;
    // The configuration's per-hour bucket is keyed by the caller's scope node.
    const perScopePerHour = rate["perTenantPerHour"];
    const now = clock.now();
    if (perPersonPerMinute > 0) {
      const taken = await store.take(
        `assistant:person:${humanOf(caller.actor).id}`,
        { capacity: perPersonPerMinute, tokensPerSecond: perPersonPerMinute / 60 },
        now,
      );
      if (!taken.allowed) return false;
    }
    if (perScopePerHour > 0 && caller.scope !== undefined) {
      const taken = await store.take(
        `assistant:scope:${caller.scope.id}`,
        { capacity: perScopePerHour, tokensPerSecond: perScopePerHour / 3600 },
        now,
      );
      if (!taken.allowed) return false;
    }
    return true;
  };

  /** True when the person has an upload left in this minute (`uploadsPerMinute`); counts this one when so. */
  const uploadAllowed = (person: string): boolean => {
    const now = clock.now().getTime();
    const recent = touch(uploads, person, () => [] as number[], cap).filter(
      (at) => now - at < 60_000,
    );
    if (recent.length >= ASSISTANT_SERVER_LIMITS.uploadsPerMinute) {
      uploads.set(person, recent);
      return false;
    }
    uploads.set(person, [...recent, now]);
    return true;
  };

  /** True when `clientId` was already seen on the thread (a repeated send); remembers it otherwise. */
  const repeated = (threadId: string, clientId: string): boolean => {
    const list = touch(seen, threadId, () => [] as string[], cap);
    if (list.includes(clientId)) return true;
    list.push(clientId);
    if (list.length > ASSISTANT_SERVER_LIMITS.clientIds) list.shift();
    return false;
  };

  /** Opens the thread a `hello` names for `caller`; `undefined` (after the refusal close) when it may not. */
  const openThread = async (
    session: Session,
    caller: AssistantCaller,
    threadId: string | null,
  ): Promise<string | undefined> => {
    const human = humanOf(caller.actor);
    if (threadId === null) {
      // Opening a thread is a write: it is rate limited like one.
      if (!(await allowed(caller))) {
        refuse(session, AssistantRefusal.RateLimited);
        return undefined;
      }
      const opened = await conversations.open({
        agent: agent.key,
        principalId: human.id,
        ...(caller.scope === undefined ? {} : { scopeId: caller.scope.id }),
      });
      return opened.id;
    }
    const found = await conversations.get(threadId);
    // Someone else's thread answers exactly like a missing one.
    if (
      found === undefined ||
      found.principalId !== human.id ||
      found.agent !== agent.key ||
      !sameScope(found.scopeId, caller)
    ) {
      refuseAndClose(session, AssistantRefusal.ThreadNotFound);
      return undefined;
    }
    return found.id;
  };

  const hello = async (
    session: Session,
    message: Extract<AssistantClientMessage, { type: "hello" }>,
  ): Promise<void> => {
    const { handshake } = session;
    if (handshake.origin !== undefined && origins.size > 0 && !origins.has(handshake.origin))
      return refuseAndClose(session, AssistantRefusal.Forbidden);
    let caller = session.caller;
    if (message.ticket !== undefined && session.boundThread === undefined) {
      const redeemed = await tickets?.redeem(message.ticket, message.threadId);
      if (
        redeemed === undefined ||
        (caller !== undefined && humanOf(caller.actor).id !== humanOf(redeemed.actor).id)
      )
        return refuseAndClose(session, AssistantRefusal.Unauthenticated);
      caller = redeemed;
      session.ticketThread = message.threadId ?? undefined;
    } else if (session.ticketThread !== undefined) {
      // A ticket signs in for one thread: a later `hello` without a new ticket may not open another.
      if (message.threadId !== session.ticketThread)
        return refuseAndClose(session, AssistantRefusal.Forbidden);
    } else if (caller !== undefined && session.boundThread === undefined) {
      // A cookie alone is cross-site WebSocket hijacking's door: it must come from an allowed origin.
      if (handshake.origin === undefined || !origins.has(handshake.origin))
        return refuseAndClose(session, AssistantRefusal.Unauthenticated);
    }
    if (caller === undefined) return refuseAndClose(session, AssistantRefusal.Unauthenticated);
    if (session.boundThread !== undefined && message.threadId !== session.boundThread)
      return refuseAndClose(session, AssistantRefusal.Forbidden);
    if (options.revalidate !== undefined) {
      const fresh = await options.revalidate(caller).catch(() => undefined);
      if (fresh === undefined) return refuseAndClose(session, AssistantRefusal.Unauthenticated);
      caller = fresh;
      session.checkedAt = clock.now().getTime();
    }
    if (!confOf(caller).enabled) return refuseAndClose(session, AssistantRefusal.Disabled);
    session.caller = caller;
    const threadId = await openThread(session, caller, message.threadId);
    if (threadId === undefined) return;
    if (message.ticket !== undefined && message.threadId === null) session.ticketThread = threadId;
    session.unlisten?.();
    session.threadId = threadId;
    session.pageContext = message.pageContext;
    write(session, {
      type: "ready",
      threadId,
      ...(session.streamId === undefined ? {} : { streamId: session.streamId }),
    });
    const head = await threads.head(threadId);
    let after = message.after ?? 0;
    // Live messages wait while the replay is read, so the connection sees one ordered stream.
    session.held = [];
    session.lastSent = 0;
    session.unlisten = hub.listen(threadId, (live) => deliver(session, live));
    if (message.history === true || message.threadId === null) {
      const running = active.get(threadId);
      // A run still going is replayed from its start: its text is not in the conversation yet.
      let upTo = running === undefined ? head : Math.min(head, running.firstSeq - 1);
      // A running run longer than the window cannot be replayed from its start: show it from now on.
      if (upTo < head && (await threads.after(threadId, upTo)) === undefined) upTo = head;
      const turns = historyOf(
        await conversations.messages(threadId),
        Math.min(
          confOf(caller).server.memory.threads.historyTurns,
          ASSISTANT_WIRE_LIMITS.historyTurns,
        ),
        withoutTurnLines,
      );
      write(session, { type: "history", threadId, upTo, turns });
      after = upTo;
    }
    const replay = await threads.after(threadId, after);
    if (replay === undefined) return refuseAndClose(session, AssistantRefusal.ReplayGone);
    session.lastSent = after;
    const held = session.held;
    session.held = undefined;
    for (const each of [...replay, ...held].toSorted((a, b) => a.seq - b.seq))
      deliver(session, each);
    await reissue(threadId, replay);
  };

  /**
   * Shows the decisions of the thread's parked runs again when the replay does not carry them (a restart, an
   * eviction, a replica that never saw them): each binding is re-issued from the stored run, keeping its first
   * expiry, and a fresh `state` is published, so a waiting run is never stuck for good.
   */
  const reissue = async (threadId: string, replay: readonly AssistantEnvelope[]): Promise<void> => {
    if (active.has(threadId)) return;
    const shown = new Set(
      replay.flatMap((each) =>
        each.type === "state" ? each.state.decisions.map((decision) => decision.token) : [],
      ),
    );
    const now = clock.now().getTime();
    for (const parked of await options.runs.parked(threadId)) {
      if (parked.pending === undefined || shown.has(parked.pending.approvalId)) continue;
      const approval = (await options.runs.approvals(parked.id)).find(
        (each) => each.approvalId === parked.pending?.approvalId,
      );
      const request = await decisionService.issue(parked, {
        ...parked.pending,
        tool: approval?.tool ?? "",
      });
      if (
        Date.parse(request.expiresAt) <= now ||
        (await options.decisionStore.isUsed(request.token))
      )
        continue;
      await hub.publish(threadId, {
        type: "state",
        state: { runId: parked.id, status: RunStatus.WaitingApproval, decisions: [request] },
      });
    }
  };

  /** The encoder steps of one run of the thread. */
  const stepsFor = (threadId: string, runId: string, conf: AssistantConfig): ChunkStep[] => {
    const openAsks = touch(asked, threadId, () => new Set<string>(), cap);
    return [
      outputCheckStep({
        checks: conf.server.privacy.outputChecks,
        specialWords: options.specialWords ?? [],
        knownIds: knownIds.get(threadId) ?? new Set(),
        hideReasoning: conf.server.models.reasoning === "hidden",
      }),
      blocksStep({
        runId,
        validator: options.validator,
        allowed: [...conf.public.blocks.allowed, ...conf.public.blocks.product],
        perAnswer: conf.server.blocks.limits.perAnswer,
        handles: handlesOf(threadId),
        now: () => clock.now(),
      }),
      askLimitStep(conf.server.tools.askUser, openAsks, runId, () => clock.now()),
      scopeStep(async () =>
        scopeOf(
          await options.runs.toolCalls(runId),
          await options.runs.approvals(runId),
          (tool) => options.toolLabels?.(tool) ?? tool,
        ),
      ),
    ];
  };

  /** The thread's record handles, made on first use. */
  const handlesOf = (threadId: string): RecordHandles => {
    return touch(handles, threadId, () => createRecordHandles(), cap);
  };

  /** Marks the thread busy before any await, so a second write right behind this one is refused. */
  const begin = (threadId: string): ActiveRun => {
    const run: ActiveRun = {
      controller: new AbortController(),
      firstSeq: Number.POSITIVE_INFINITY,
    };
    active.set(threadId, run);
    return run;
  };

  /** Publishes the run's closing `state`: its status and, when it parked, its bound decision. */
  const settle = async (threadId: string, runId: string, reply: Promise<AgentReply>) => {
    const settled = await reply.then(
      (value) => value,
      () => undefined,
    );
    const status = settled?.status ?? (await options.runs.get(runId))?.status ?? RunStatus.Failed;
    const stored = settled?.pending === undefined ? undefined : await options.runs.get(runId);
    const decisions =
      settled?.pending === undefined || stored === undefined
        ? []
        : [await decisionService.issue(stored, settled.pending)];
    await hub.publish(threadId, { type: "state", state: { runId, status, decisions } });
  };

  /** Runs one turn of the thread for `caller` and encodes it; the run's `state` closes it. */
  /**
   * The page line before a prompt: the page context of the last `hello`, re-checked against the caller through
   * `resolvePageContext` (ids its `Facts` lookup refuses are dropped), nothing on a denied route, and without the
   * host's page sources only the app and route (an id nobody checked never reaches the model).
   */
  const pageLineOf = async (
    session: Session | undefined,
    threadId: string,
    conf: AssistantConfig,
  ): Promise<string> => {
    const page = session?.pageContext;
    if (page === undefined || conf.server.privacy.deniedRoutes.includes(page.route)) return "";
    if (options.pageSources === undefined)
      return pageContextLine({ app: page.app, route: page.route, records: [] });
    const { v: _v, ...context } = page;
    const resolved = await resolvePageContext(context as never, options.pageSources).catch(
      () => undefined,
    );
    if (resolved === undefined) return "";
    const known = touch(knownIds, threadId, () => new Set<string>(), cap);
    for (const record of resolved.records) known.add(record.id.toLowerCase());
    return pageContextLine(resolved);
  };

  /** Answers a turn the topic checks settled without the model: a fixed answer, a refusal or a hand-off. */
  const answerWithout = async (
    threadId: string,
    caller: AssistantCaller,
    plan: Exclude<TurnPlan, { kind: "model" }>,
  ): Promise<void> => {
    const runId = randomId("fix_");
    const event = (kind: string, data?: Record<string, Json>): UIMessageChunk => ({
      type: "data-run-event",
      data: { runId, kind, at: clock.now().toISOString(), ...(data === undefined ? {} : { data }) },
    });
    let chunks: UIMessageChunk[];
    if (plan.kind === "fixed") {
      const framed = replyChunks(runId, plan.text);
      chunks = [
        ...framed.slice(0, -1),
        ...plan.sources.map((url, index): UIMessageChunk => ({
          type: "source-url",
          sourceId: `${runId}-s${index}`,
          url,
        })),
        ...framed.slice(-1),
      ];
    } else if (plan.kind === "refuse") {
      chunks = [{ type: "start", messageId: runId }, event("topic_refused"), { type: "finish" }];
    } else {
      const human = humanOf(caller.actor);
      const accepted =
        options.handoff === undefined
          ? false
          : (
              await options.handoff
                .handoff({
                  threadId,
                  principalId: human.id,
                  ...(caller.scope === undefined ? {} : { scopeId: caller.scope.id }),
                  reason: plan.intent,
                })
                .catch(() => ({ accepted: false }))
            ).accepted;
      await audited({
        kind: "handoff",
        principalId: human.id,
        ...(caller.scope === undefined ? {} : { scopeId: caller.scope.id }),
        threadId,
        outcome: accepted ? "ok" : "refused",
        ...(accepted ? {} : { code: "unavailable" }),
      });
      chunks = [
        { type: "start", messageId: runId },
        event("handoff", { accepted }),
        { type: "finish" },
      ];
    }
    await encodeRun(chunks, [], (chunk) => hub.publish(threadId, { type: "chunk", runId, chunk }));
    await hub.publish(threadId, {
      type: "state",
      state: { runId, status: RunStatus.Completed, decisions: [] },
    });
  };

  /**
   * The attachments a `send` names, as the bound `FileStore` kept them for the caller's person in the caller's scope
   * (`describe`: the stored name, checked media type and size, never the client's reference), or `undefined` when one
   * is not held for them, is named twice, is of a kind the effective rules no longer allow, or the files or images
   * exceed `maxFiles` or `maxImages`; none named is an empty list. A foreign key and a missing one answer alike, so a
   * `send` cannot probe for another person's files.
   */
  const storedAttachments = async (
    caller: AssistantCaller,
    refs: readonly AttachmentRef[],
  ): Promise<readonly AttachmentRef[] | undefined> => {
    if (refs.length === 0) return [];
    const rules = confOf(caller).public.attachments;
    const files = options.files;
    const keys = new Set(refs.map((ref) => ref.id));
    if (
      files === undefined ||
      !rules.enabled ||
      keys.size !== refs.length ||
      refs.length > rules.maxFiles
    )
      return undefined;
    const who = { scope: fileScopeOf(caller), owner: humanOf(caller.actor).id };
    const stored = await Promise.all(
      refs.map((ref) => files.describe(ref.id, who).catch(() => undefined)),
    );
    const checked: AttachmentRef[] = [];
    let images = 0;
    for (const [index, ref] of refs.entries()) {
      const held = stored[index];
      const kind =
        held !== undefined && Object.hasOwn(ATTACHMENT_MEDIA_TYPES, held.mediaType)
          ? ATTACHMENT_MEDIA_TYPES[held.mediaType]?.kind
          : undefined;
      if (held === undefined || kind === undefined || !rules.kinds.includes(kind)) return undefined;
      if (kind === "image") images += 1;
      checked.push({ id: ref.id, name: held.name, mediaType: held.mediaType, bytes: held.bytes });
    }
    return images > rules.maxImages ? undefined : checked;
  };

  const runTurn = async (
    session: Session | undefined,
    caller: AssistantCaller,
    threadId: string,
    text: string,
    ref: string,
    claimed?: ActiveRun,
    attachments: readonly AttachmentRef[] = [],
  ): Promise<void> => {
    const run = claimed ?? begin(threadId);
    const conf = confOf(caller);
    try {
      run.firstSeq = (await threads.head(threadId)) + 1;
      // The checks before any model call: the topic, then the page the person is on.
      const plan = await planTurn(text, {
        config: conf,
        intents: options.intents,
        intentOptions: options.intentOptions,
        locale: caller.locale,
      });
      if (plan.kind !== "model") {
        await answerWithout(threadId, caller, plan);
        return;
      }
      // The page line, then the checked attachments as `store:` links, then the person's words, whose own server-like
      // lines are escaped so only the server writes those.
      const prompt = `${await pageLineOf(session, threadId, conf)}${attachmentsLine(attachments)}${neutralTurnText(text)}`;
      const loopAgent = {
        ...agent,
        maxSteps: Math.min(agent.maxSteps, conf.server.models.maxSteps),
      };
      let stream;
      try {
        stream = await runtime.stream(loopAgent, prompt, {
          actor: caller.actor,
          conversationId: threadId,
          ...(caller.scope === undefined ? {} : { scope: caller.scope }),
          ...(caller.locale === undefined ? {} : { locale: caller.locale }),
          abortSignal: run.controller.signal,
        });
      } catch {
        // A prompt refused before any run opened (a guardrail block): nothing was stored or streamed.
        if (session !== undefined) refuse(session, AssistantRefusal.InvalidMessage, ref);
        return;
      }
      const { runId } = stream;
      await encodeRun(
        stream.uiStream,
        stepsFor(threadId, runId, conf),
        (chunk) => hub.publish(threadId, { type: "chunk", runId, chunk }),
        () => [notShown(runId)],
      );
      await settle(threadId, runId, stream.reply);
    } finally {
      if (active.get(threadId) === run) active.delete(threadId);
    }
  };

  /** The run event that stands in for a chunk the wire refused, so nothing is dropped silently. */
  const notShown = (runId: string): UIMessageChunk => ({
    type: "data-run-event",
    data: { runId, kind: "part_not_shown", at: clock.now().toISOString() },
  });

  /**
   * Resumes the run an accepted press names: `AgentRuntime.resume` (whose gate re-checks the approval), its settled
   * answer encoded as one text part, then its `state`; a `change` then runs its edit request as the next turn.
   */
  const resumeRun = async (
    outcome: Extract<DecisionOutcome, { ok: true }>,
    token: string,
    locale: string | undefined,
    run: ActiveRun,
  ): Promise<void> => {
    const { threadId, runId } = outcome;
    let asker: AssistantCaller | undefined;
    try {
      run.firstSeq = (await threads.head(threadId)) + 1;
      const stored = await options.runs.get(runId);
      if (stored !== undefined)
        asker = {
          actor: stored.actor,
          ...(stored.scope === undefined ? {} : { scope: stored.scope }),
        };
      const reply = runtime.resume(
        runId,
        { approvalId: token, granted: outcome.granted },
        run.controller.signal,
        locale,
      );
      const text = await reply.then(
        (value) => value.text,
        () => "",
      );
      // A granted approval ran the write: on record, by run, never its arguments or output.
      if (outcome.granted && stored !== undefined)
        await audited({
          kind: "write",
          principalId: humanOf(stored.actor).id,
          ...(stored.scope === undefined ? {} : { scopeId: stored.scope.id }),
          threadId,
          runId,
          outcome: (await reply.then(
            () => true,
            () => false,
          ))
            ? "ok"
            : "refused",
        });
      await encodeRun(
        replyChunks(runId, text),
        stepsFor(threadId, runId, confOf(asker)),
        (chunk) => hub.publish(threadId, { type: "chunk", runId, chunk }),
        () => [notShown(runId)],
      );
      await settle(threadId, runId, reply);
    } finally {
      if (active.get(threadId) === run) active.delete(threadId);
    }
    if (outcome.change !== undefined && asker !== undefined)
      await runTurn(undefined, { ...asker, locale }, threadId, outcome.change, token);
  };

  /** Checks one press and, when accepted, resumes its run; the refusal code otherwise. */
  const decide = async (press: DecisionPress): Promise<AssistantRefusal | undefined> => {
    // The thread is claimed busy before the press is checked, with no await in between, so a `send` on another tab
    // cannot start a second run on the conversation while this one resumes.
    const threadId = await decisionService.threadOf(press.token);
    if (threadId !== undefined && active.has(threadId)) return AssistantRefusal.Busy;
    const run = threadId === undefined ? undefined : begin(threadId);
    const outcome = await decisionService
      .press(press)
      .catch((): DecisionOutcome => ({ ok: false, code: AssistantRefusal.DecisionExpired }));
    if (!outcome.ok && threadId !== undefined && active.get(threadId) === run)
      active.delete(threadId);
    await audited({
      kind: "decision",
      principalId: humanOf(press.presser.actor).id,
      ...(press.presser.scope === undefined ? {} : { scopeId: press.presser.scope.id }),
      ...(outcome.ok ? { threadId: outcome.threadId, runId: outcome.runId } : {}),
      outcome: outcome.ok ? "ok" : "refused",
      code: outcome.ok ? press.decision : outcome.code,
    });
    if (!outcome.ok) return outcome.code;
    void resumeRun(outcome, press.token, press.presser.locale, run ?? begin(outcome.threadId));
    return undefined;
  };

  const onThreadMessage = async (session: Session, message: ThreadMessage): Promise<void> => {
    const { caller, threadId } = session;
    if (caller === undefined || threadId === undefined) return;
    const ref = refOf(message);
    switch (message.type) {
      case "ping": {
        write(session, { type: "pong" });
        return;
      }
      case "stop": {
        active.get(threadId)?.controller.abort();
        return;
      }
      default:
    }
    // The caller is re-checked before each write (at most every `revalidateMs`), so a revoked session or a person
    // removed from the scope stops at once.
    if (
      options.revalidate !== undefined &&
      clock.now().getTime() - session.checkedAt >= (options.revalidateMs ?? 30_000)
    ) {
      const fresh = await options.revalidate(caller).catch(() => undefined);
      if (fresh === undefined || humanOf(fresh.actor).id !== humanOf(caller.actor).id)
        return refuseAndClose(session, AssistantRefusal.Unauthenticated);
      if (fresh.scope?.id !== caller.scope?.id)
        return refuseAndClose(session, AssistantRefusal.Forbidden);
      session.caller = fresh;
      session.checkedAt = clock.now().getTime();
      return onThreadMessage(session, message);
    }
    if (!(await allowed(caller))) return refuse(session, AssistantRefusal.RateLimited, ref);
    if (message.type === "send") {
      if (!confOf(caller).public.modes.includes(message.mode))
        return refuse(session, AssistantRefusal.ModeNotOffered, ref);
      // Every attachment must be a file the store holds for this person in this scope, within the counts. It is read
      // before the busy check, so nothing awaits between that check and `begin`: two sends can never both run.
      const attachments = await storedAttachments(caller, message.attachments);
      if (attachments === undefined) return refuse(session, AssistantRefusal.InvalidMessage, ref);
      if (active.has(threadId)) return refuse(session, AssistantRefusal.Busy, ref);
      if (repeated(threadId, message.clientId)) return;
      // The turn streams on; the connection reads its next frame (a `stop`) meanwhile.
      void runTurn(
        session,
        caller,
        threadId,
        message.text,
        message.clientId,
        undefined,
        attachments,
      );
      return;
    }
    if (message.type === "reply") {
      const openAsks = asked.get(threadId);
      if (openAsks?.has(message.askId) !== true)
        return refuse(session, AssistantRefusal.InvalidMessage, ref);
      if (active.has(threadId)) return refuse(session, AssistantRefusal.Busy, ref);
      openAsks.delete(message.askId);
      const text =
        message.skip === true ? "(skipped)" : (message.text ?? (message.values ?? []).join(", "));
      void runTurn(session, caller, threadId, text, message.askId);
      return;
    }
    const code = await decide({
      token: message.token,
      decision: message.decision,
      ...(message.note === undefined ? {} : { note: message.note }),
      presser: caller,
      source: "in_app",
    });
    if (code !== undefined) refuse(session, code, ref);
  };

  const connect = (
    socket: AssistantSocket,
    handshake: AssistantHandshake,
    sse?: { readonly streamId: string; readonly threadId: string },
  ): AssistantConnection => {
    const session: Session = {
      caller: handshake.caller,
      threadId: undefined,
      unlisten: undefined,
      lastSent: 0,
      held: undefined,
      isClosed: false,
      streamId: sse?.streamId,
      pageContext: undefined,
      ticketThread: undefined,
      checkedAt: 0,
      boundThread: sse?.threadId,
      socket,
      handshake,
    };
    // One frame at a time, in arrival order: a `send` right after `hello` must find the thread open.
    let queue: Promise<void> = Promise.resolve();
    const handle = async (data: unknown): Promise<void> => {
      if (session.isClosed) return;
      if (typeof data !== "string" || bytesOf(data) > ASSISTANT_SERVER_LIMITS.inboundBytes)
        return refuse(session, AssistantRefusal.InvalidMessage);
      let json: unknown;
      try {
        json = JSON.parse(data);
      } catch {
        return refuse(session, AssistantRefusal.InvalidMessage);
      }
      const parsed = ASSISTANT_CLIENT_MESSAGE_SCHEMA.safeParse(json);
      if (!parsed.success) return refuse(session, AssistantRefusal.InvalidMessage);
      const message = parsed.data as AssistantClientMessage;
      if (message.type === "hello") return hello(session, message);
      if (session.threadId === undefined)
        return session.caller === undefined
          ? refuseAndClose(session, AssistantRefusal.Unauthenticated)
          : refuse(session, AssistantRefusal.InvalidMessage, refOf(message));
      return onThreadMessage(session, message);
    };
    return {
      receive(data) {
        // A turn only starts here and streams on, so a long answer never holds the queue.
        queue = queue.then(() => handle(data)).catch(() => undefined);
        return queue;
      },
      closed() {
        session.isClosed = true;
        session.unlisten?.();
        session.unlisten = undefined;
      },
    };
  };

  const sseStream = async (request: Request, handshake: AssistantHandshake): Promise<Response> => {
    const url = new URL(request.url);
    const threadParam = url.searchParams.get("threadId");
    let threadId: string | null = threadParam === null || threadParam === "" ? null : threadParam;
    const ticket = request.headers.get("x-assistant-ticket");
    const afterParam = Number(url.searchParams.get("after") ?? "0");
    const after = Number.isSafeInteger(afterParam) && afterParam > 0 ? afterParam : 0;
    let caller = handshake.caller;
    const byTicket = ticket !== null;
    if (handshake.origin !== undefined && origins.size > 0 && !origins.has(handshake.origin))
      return refusal(403);
    if (ticket !== null) {
      const redeemed = await tickets?.redeem(ticket, threadId);
      if (redeemed === undefined) return refusal(401);
      caller = redeemed;
    } else if (caller !== undefined && !sameOrigin(request, handshake, origins))
      return refusal(401);
    if (caller === undefined) return refusal(401);
    if (options.revalidate !== undefined) {
      caller = await options.revalidate(caller).catch(() => undefined);
      if (caller === undefined) return refusal(401);
    }
    if (!confOf(caller).enabled) return refusal(423);
    const human = humanOf(caller.actor);
    if (threadId === null) {
      if (!(await allowed(caller))) return refusal(429);
      threadId = (
        await conversations.open({
          agent: agent.key,
          principalId: human.id,
          ...(caller.scope === undefined ? {} : { scopeId: caller.scope.id }),
        })
      ).id;
    } else {
      const found = await conversations.get(threadId);
      if (
        found === undefined ||
        found.principalId !== human.id ||
        found.agent !== agent.key ||
        !sameScope(found.scopeId, caller)
      )
        return refusal(404);
      // Refusals known at open are HTTP statuses on SSE, so the client handles them like a socket's close code.
      if (after > 0 && (await threads.after(threadId, after)) === undefined) return refusal(410);
    }
    const streamId = randomId("str_");
    const encoder = new TextEncoder();
    let controller: ReadableStreamDefaultController<Uint8Array> | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;
    const end = (): void => {
      clearInterval(timer);
      streams.delete(streamId);
      connection.closed();
    };
    const socket: AssistantSocket = {
      send: (data) => controller?.enqueue(encoder.encode(`data: ${data}\n\n`)),
      close: () => {
        end();
        try {
          controller?.close();
        } catch {
          // Already closed by the client.
        }
      },
    };
    const connection = connect(socket, { ...handshake, caller }, { streamId, threadId });
    streams.set(streamId, { connection, caller, byTicket });
    const body = new ReadableStream<Uint8Array>({
      start(opened) {
        controller = opened;
        opened.enqueue(
          encoder.encode(`data: ${JSON.stringify({ type: "ready", threadId, streamId })}\n\n`),
        );
        const every = options.sseHeartbeatMs ?? ASSISTANT_SERVER_LIMITS.sseHeartbeatMs;
        if (every > 0)
          timer = setInterval(() => opened.enqueue(encoder.encode(": ping\n\n")), every);
      },
      cancel: end,
    });
    request.signal.addEventListener("abort", end);
    return new Response(body, {
      status: 200,
      headers: { "content-type": "text/event-stream", "cache-control": "no-store" },
    });
  };

  const ssePost = async (request: Request, handshake: AssistantHandshake): Promise<Response> => {
    const streamId = request.headers.get("x-assistant-stream");
    const entry = streamId === null ? undefined : streams.get(streamId);
    if (entry === undefined) return refusal(403);
    if (
      handshake.caller !== undefined &&
      humanOf(handshake.caller.actor).id !== humanOf(entry.caller.actor).id
    )
      return refusal(403);
    // A cookie stream's writes need an allowed `Origin` (browsers send it on every POST), so a cross-site form
    // cannot write; a ticket stream's random id is its capability.
    if (!entry.byTicket && (handshake.origin === undefined || !origins.has(handshake.origin)))
      return refusal(403);
    const length = Number(request.headers.get("content-length") ?? "0");
    if (length > ASSISTANT_SERVER_LIMITS.inboundBytes) return refusal(413);
    const text = await request.text();
    if (bytesOf(text) > ASSISTANT_SERVER_LIMITS.inboundBytes) return refusal(413);
    void entry.connection.receive(text);
    return new Response(null, { status: 202 });
  };

  return {
    accept: (socket, handshake) => connect(socket, handshake),
    decide,
    async forget(threadId) {
      for (const map of [seen, asked, handles, knownIds]) map.delete(threadId);
      await options.decisionStore.forget(threadId);
    },
    async record(caller, threadId, handle) {
      const found = await conversations.get(threadId);
      if (found === undefined || found.principalId !== humanOf(caller.actor).id) return undefined;
      return handles.get(threadId)?.idOf(handle);
    },
    sse: (request, handshake) =>
      request.method === "POST" ? ssePost(request, handshake) : sseStream(request, handshake),
    async mintTicket(caller, threadId) {
      if (tickets === undefined) throw new RangeError("createAssistantServer: no ticket key");
      return tickets.mint(caller, threadId);
    },
    async upload(caller, file, current) {
      const conf = confOf(caller);
      if (options.files === undefined || !conf.enabled) return { ok: false, reason: "disabled" };
      // An upload is a write: it takes from the same buckets as a message. With no bucket store bound, a process-local
      // window still caps each person's uploads, so files never pile up unbounded.
      if (!(await allowed(caller))) return { ok: false, reason: "rate_limited" };
      if (options.rateLimits === undefined && !uploadAllowed(humanOf(caller.actor).id))
        return { ok: false, reason: "rate_limited" };
      const accepted = await acceptAttachment(file, {
        rules: conf.public.attachments,
        files: options.files,
        converter: options.converter,
        scope: fileScopeOf(caller),
        owner: humanOf(caller.actor).id,
        ...(current === undefined ? {} : { current }),
      });
      if (!accepted.ok) return accepted;
      return {
        ok: true,
        ref: accepted.ref,
        link: accepted.link,
        ...(accepted.text === undefined ? {} : { text: accepted.text }),
      };
    },
    async fileUrl(caller, key, ttlSeconds = 300) {
      // The same person and scope the send check and `upload` use, so a link opens only for the file's owner.
      if (options.files === undefined) return undefined;
      return options.files
        .url(key, { scope: fileScopeOf(caller), owner: humanOf(caller.actor).id, ttlSeconds })
        .catch(() => undefined);
    },
    async publicConfig(caller) {
      // The person's minor answer comes from the policy `SpeechService` enforces; the configuration's own minors rule
      // still applies on top, so the stricter of the two wins. With no policy bound nobody's age can be checked, so
      // dictation stays on the device for everyone (and never offers a cloud option `SpeechService` would refuse).
      const minor =
        options.speechPolicy === undefined
          ? true
          : await speechMinorOf(options.speechPolicy, caller);
      return publicConfigFor(confOf(caller), { minor });
    },
  };
}
