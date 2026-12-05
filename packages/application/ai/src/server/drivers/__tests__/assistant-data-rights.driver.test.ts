/**
 * Stackra file contract:
 * Purpose: unit tests of the data rights and the audit trail (STA-3322): `AssistantDataRightsDriver.export` gives a person's
 *          threads with every turn and nobody else's; `erase` removes their conversations, the runs that acted for them
 *          (including a run in someone else's conversation) and each envelope log, idempotently; both are audited as
 *          ids and counts; the server audits each decision press, the write after an approval and each hand-off, only
 *          for the kinds the configuration lists, and never with message text.
 * Boundary: test only; the memory stores, AI SDK's mock model and a recording `AuditSink`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decision 28); ADR 0189 (decisions 1 and 2).
 */
import { Driver } from "@stackra/container";
import { describe, expect, it } from "@stackra/testing";

import { RunStatus } from "#contracts/enums/run-status.enum";
import { AuditSink } from "#contracts/ports/audit-sink.port";
import { HandoffTarget } from "#contracts/ports/handoff-target.port";
import type { AssistantAuditEvent } from "#contracts/types/assistant-audit-event.type";
import { AssistantDataRightsDriver } from "#server/drivers/assistant-data-rights.driver";
import { kit } from "#server/functions/__tests__/assistant-server.fixture";

const {
  AGENT,
  CONFIG,
  HUMAN,
  OTHER,
  cookieSocket,
  generatedText,
  runtimeOf,
  serverOf,
  streamedCall,
} = kit;

/** Records every audit entry. */
class Audit extends Driver(AuditSink) {
  readonly events: AssistantAuditEvent[] = [];

  async record(event: AssistantAuditEvent): Promise<void> {
    this.events.push(event);
  }
}

/** Refuses every hand-off. */
class NoHumans extends Driver(HandoffTarget) {
  async handoff(): Promise<{ readonly accepted: boolean }> {
    return { accepted: false };
  }
}

const isState = (frame: { type: string }) => frame.type === "state";

describe(AssistantDataRightsDriver, () => {
  it("exports a person's threads with every turn, and erases them with their runs and logs", async () => {
    const parts = runtimeOf([], [generatedText("Answer one"), generatedText("Answer two")]);
    const audit = new Audit();
    const rights = new AssistantDataRightsDriver(
      parts.conversations,
      parts.runs,
      parts.threads,
      parts.decisionStore,
      parts.clock,
      audit,
    );
    const mine = await parts.runtime.prompt(AGENT, "[page console/orders]\n\nQuestion one", {
      actor: HUMAN,
    });
    const theirs = await parts.runtime.prompt(AGENT, "Their question", { actor: OTHER });
    // A run that acted for the person in someone else's conversation.
    await parts.runs.create({
      conversationId: theirs.conversationId,
      agent: AGENT.key,
      actor: HUMAN,
      status: RunStatus.Completed,
    });
    await parts.threads.append(mine.conversationId, {
      type: "state",
      state: { runId: mine.runId, status: "completed", decisions: [] },
    });
    const exported = await rights.export(HUMAN.id);
    expect(exported.threads).toHaveLength(1);
    expect(exported.threads[0]?.turns.map((turn) => [turn.role, turn.text])).toEqual([
      ["user", "Question one"],
      ["assistant", "Answer one"],
    ]);
    expect(await rights.erase(HUMAN.id)).toEqual({ threads: 1, runs: 2 });
    expect(await parts.conversations.ofPrincipal(HUMAN.id)).toEqual([]);
    expect(await parts.threads.head(mine.conversationId)).toBe(0);
    expect(await parts.conversations.get(theirs.conversationId)).toBeDefined();
    expect(await rights.erase(HUMAN.id)).toEqual({ threads: 0, runs: 0 });
    expect(audit.events.map((event) => [event.kind, event.counts])).toEqual([
      ["export", { threads: 1, turns: 2 }],
      ["erase", { threads: 1, runs: 2 }],
      ["erase", { threads: 0, runs: 0 }],
    ]);
    expect(JSON.stringify(audit.events)).not.toContain("Question");
  });
});

describe("createAssistantServer audit", () => {
  it("audits each press, the write after an approval and a hand-off, with ids and counts only", async () => {
    const audit = new Audit();
    const config = {
      ...CONFIG,
      server: {
        ...CONFIG.server,
        persona: { ...CONFIG.server.persona, topics: { refuse: [], handoff: ["human"] } },
      },
    };
    const { server } = await serverOf(
      [streamedCall("call_1")],
      {
        audit,
        config,
        handoff: new NoHumans(),
        intents: [{ key: "human", phrases: ["talk to a human"] }],
      },
      [generatedText("Sent the secret letter.")],
    );
    const { socket, send } = cookieSocket(server);
    await send({ type: "hello", threadId: null });
    await send({
      type: "send",
      clientId: "c1",
      text: "Send the secret letter",
      attachments: [],
      mode: "ask",
    });
    await socket.waitFor(isState);
    await send({ type: "decide", token: "apr_1", decision: "approve" });
    await socket.waitFor(() => socket.of("state").length === 2);
    await send({ type: "decide", token: "apr_1", decision: "approve" });
    await send({
      type: "send",
      clientId: "c2",
      text: "talk to a human",
      attachments: [],
      mode: "ask",
    });
    await socket.waitFor(() => socket.of("state").length === 3);
    const threadId = socket.of("ready")[0]?.threadId;
    expect(audit.events.map(({ kind, outcome, code }) => [kind, outcome, code])).toEqual([
      ["decision", "ok", "approve"],
      ["write", "ok", undefined],
      ["decision", "refused", "decision_used"],
      ["handoff", "refused", "unavailable"],
    ]);
    expect(audit.events.every((event) => event.principalId === HUMAN.id)).toBe(true);
    expect(audit.events[0]).toMatchObject({ threadId, runId: expect.stringMatching(/^airun_/) });
    expect(JSON.stringify(audit.events)).not.toContain("secret");
  });

  it("audits only the kinds the configuration lists", async () => {
    const audit = new Audit();
    const config = {
      ...CONFIG,
      server: { ...CONFIG.server, audit: { record: "ids_and_counts" as const, events: [] } },
    };
    const { server } = await serverOf([streamedCall("call_1")], { audit, config }, [
      generatedText("Sent."),
    ]);
    const { socket, send } = cookieSocket(server);
    await send({ type: "hello", threadId: null });
    await send({ type: "send", clientId: "c1", text: "Send it", attachments: [], mode: "ask" });
    await socket.waitFor(isState);
    await send({ type: "decide", token: "apr_1", decision: "approve" });
    await socket.waitFor(() => socket.of("state").length === 2);
    expect(audit.events).toEqual([]);
  });
});
