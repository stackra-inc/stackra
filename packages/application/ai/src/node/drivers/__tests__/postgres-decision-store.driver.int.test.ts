/**
 * Stackra file contract:
 * Purpose: Postgres integration tests of `PostgresDecisionStoreDriver` (migration 0007): two assistant server instances
 *          over one database, each with its own repositories, decision store and thread log, share a parked run's
 *          decision: a press on the second instance resumes the run, and a second press on either is used up by the
 *          conditional update; of two concurrent claims exactly one wins; `forget` clears a thread's bindings.
 * Boundary: test only; a Testcontainers Postgres (`usePostgres`), the tenant's session (`asTenant`), AI SDK's mock
 *           model. Run with `test:int`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0182 (the int tier); ADR 0538 (decision 24, amendment of
 *                     2026-12-05).
 */
import type { PublicId, ScopeRef } from "@stackra/contracts";
import { compileMigration, CrudService, registerModelPartners } from "@stackra/database";
import { usePostgres } from "@stackra/database/testing";
import { BelongsToTenantMacro } from "@stackra/tenancy/node";
import { asTenant } from "@stackra/tenancy/testing";
import { describe, expect, it } from "@stackra/testing";

import { RunApprovalStatus } from "#contracts/enums/run-approval-status.enum";
import { RunStatus } from "#contracts/enums/run-status.enum";
import { MemoryThreadStoreDriver } from "#core/drivers/memory-thread-store.driver";
import { CreateAiTablesMigration } from "#node/database/migrations/0001-create-ai-tables.migration";
import { DropEmbeddingsMigration } from "#node/database/migrations/0002-drop-embeddings.migration";
import { AppendOnlyAiTablesMigration } from "#node/database/migrations/0003-append-only-ai-tables.migration";
import { AddClientToolParkMigration } from "#node/database/migrations/0004-add-client-tool-park.migration";
import { RunStepsAppendOnlyMigration } from "#node/database/migrations/0005-run-steps-append-only.migration";
import { RenameRunPoliciesMigration } from "#node/database/migrations/0006-rename-run-policies.migration";
import { AddDecisionBindingsMigration } from "#node/database/migrations/0007-add-decision-bindings.migration";
import { PostgresConversationStoreDriver } from "#node/drivers/postgres-conversation-store.driver";
import { PostgresDecisionStoreDriver } from "#node/drivers/postgres-decision-store.driver";
import { PostgresRunStoreDriver } from "#node/drivers/postgres-run-store.driver";
import { AI_ENTITIES } from "#node/entities.gen";
import { Conversation } from "#node/models/conversation.model";
import { Message } from "#node/models/message.model";
import { RunApproval } from "#node/models/run-approval.model";
import { RunStep } from "#node/models/run-step.model";
import { Run } from "#node/models/run.model";
import { ToolCall } from "#node/models/tool-call.model";
import { createAssistantServer } from "#server/functions/create-assistant-server.function";
import { kit } from "#server/functions/__tests__/assistant-server.fixture";

const { FakeSocket, HUMAN, ORIGIN, generatedText, serverOf, streamedCall } = kit;

/** The conversation rows. */
class Conversations extends CrudService<Conversation> {}

/** The message rows. */
class Messages extends CrudService<Message> {}

/** The run rows. */
class Runs extends CrudService<Run> {}

/** The step rows. */
class Steps extends CrudService<RunStep> {}

/** The tool call rows. */
class Calls extends CrudService<ToolCall> {}

/** The approval rows. */
class Approvals extends CrudService<RunApproval> {}

registerModelPartners([
  [Conversations, Conversation],
  [Messages, Message],
  [Runs, Run],
  [Steps, RunStep],
  [Calls, ToolCall],
  [Approvals, RunApproval],
]);

usePostgres({
  entities: AI_ENTITIES,
  migrations: [
    CreateAiTablesMigration,
    DropEmbeddingsMigration,
    AppendOnlyAiTablesMigration,
    AddClientToolParkMigration,
    RunStepsAppendOnlyMigration,
    RenameRunPoliciesMigration,
    AddDecisionBindingsMigration,
  ].map((migration, index) =>
    compileMigration(migration, {
      schema: "ai",
      createsSchema: index === 0,
      macros: [BelongsToTenantMacro],
    }),
  ),
});

/** The tenant. */
const SCOPE: ScopeRef = { id: "scp_01j9z3k4m5n6p7q8r9s0t1v2f1", path: "platform.acme" };

/** The caller, acting in the tenant. */
const CALLER = { actor: { ...HUMAN, scopeId: SCOPE.id }, scope: SCOPE };

/** Runs `work` in the tenant's session, as the host does for every socket frame. */
const inScope = <T>(work: () => Promise<T>): Promise<T> =>
  asTenant(SCOPE.id as PublicId<"scp">, work, { scope: SCOPE });

/** One server instance: its own repositories, decision store and thread log over the shared database. */
async function instance() {
  const runs = new PostgresRunStoreDriver(new Runs(), new Steps(), new Calls(), new Approvals());
  const conversations = new PostgresConversationStoreDriver(
    new Conversations(),
    new Messages(),
    new Runs(),
    new Steps(),
    new Calls(),
    new Approvals(),
  );
  const decisionStore = new PostgresDecisionStoreDriver(new Approvals());
  const built = await serverOf([streamedCall("call_1")], {}, [generatedText("Sent.")]);
  const runtime = kit.runtimeOf([streamedCall("call_1")], [generatedText("Sent.")], {
    conversations,
    runs,
  });
  // The stored approval's time is the database's: the clocks read the real time, so its lifetime is real too.
  runtime.clock.at = new Date();
  built.clock.at = new Date();
  const server = createAssistantServer({
    ...built.options,
    runtime: runtime.runtime,
    conversations,
    runs,
    threads: new MemoryThreadStoreDriver(),
    decisionStore,
  });
  return { server, decisionStore, runs, dispatcher: runtime.dispatcher };
}

/** Polls `test` until it holds. */
async function until(test: () => boolean | Promise<boolean>, ms = 5000): Promise<void> {
  const start = Date.now();
  while (!(await test())) {
    if (Date.now() - start > ms) throw new Error("until: timed out");
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 20);
    });
  }
}

describe(PostgresDecisionStoreDriver, () => {
  it("shares a parked run's decision between two instances, and uses its token once", async () => {
    const first = await instance();
    const second = await instance();
    const socket = new FakeSocket();
    const connection = first.server.accept(socket, { caller: CALLER, origin: ORIGIN });
    await inScope(async () => {
      await connection.receive(JSON.stringify({ type: "hello", threadId: null }));
      await connection.receive(
        JSON.stringify({
          type: "send",
          clientId: "c1",
          text: "Send it",
          attachments: [],
          mode: "ask",
        }),
      );
      await until(() => socket.of("state").length === 1);
    });
    const token = socket.of("state")[0]?.state.decisions[0]?.token ?? "";
    expect(token).toBe("apr_1");
    const press = { token, decision: "approve", presser: CALLER, source: "in_app" } as const;
    const threadId = socket.of("ready")[0]?.threadId ?? "";
    // The resume runs on after the press returns: the tenant session stays open until the run has settled, as a
    // host's per-frame session would for the work a frame starts.
    await inScope(async () => {
      expect(await second.server.decide(press)).toBeUndefined();
      await until(async () => (await first.runs.parked(threadId)).length === 0);
      await until(
        async () =>
          (await first.runs.get(socket.of("state")[0]?.state.runId ?? ""))?.status === "completed",
      );
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 200);
      });
    });
    expect(second.dispatcher.calls.at(-1)?.approvalId).toBe("apr_1");
    expect(await inScope(() => first.server.decide(press))).toBe("decision_used");
    expect(await inScope(() => first.decisionStore.isUsed(token))).toBe(true);
  });

  it("lets exactly one of two concurrent claims win, and forgets a thread's bindings", async () => {
    const first = await instance();
    const second = await instance();
    const socket = new FakeSocket();
    const connection = first.server.accept(socket, { caller: CALLER, origin: ORIGIN });
    const threadId = await inScope(async () => {
      await connection.receive(JSON.stringify({ type: "hello", threadId: null }));
      return socket.of("ready")[0]?.threadId ?? "";
    });
    const won = await inScope(async () => {
      const conversation = {
        threadId,
        runId: "airun_x",
        toolCallId: "t",
        tool: "x",
        hash: "h",
        owner: HUMAN.id,
      };
      // A binding needs its approval row: record one the way the runtime does when a run parks.
      const run = await first.runs.create({
        conversationId: threadId,
        agent: "kit_assistant",
        actor: CALLER.actor,
        status: RunStatus.WaitingApproval,
      });
      await first.runs.recordApproval({
        approvalId: "apr_race",
        runId: run.id,
        toolCallId: "t",
        tool: "x",
        status: RunApprovalStatus.Pending,
        at: new Date(),
      });
      await first.decisionStore.put({
        ...conversation,
        runId: run.id,
        approvers: [],
        expiresAt: Date.now() + 60_000,
        request: {
          kind: "approval",
          token: "apr_race",
          expiresAt: new Date().toISOString(),
          undoable: false,
        },
      });
      expect(
        (await second.decisionStore.forThread(threadId)).map((each) => each.request.token),
      ).toContain("apr_race");
      return Promise.all([
        first.decisionStore.claim("apr_race"),
        second.decisionStore.claim("apr_race"),
      ]);
    });
    expect(won.toSorted()).toEqual([false, true]);
    await inScope(() => first.decisionStore.forget(threadId));
    expect(await inScope(() => second.decisionStore.get("apr_race"))).toBeUndefined();
  });
});
