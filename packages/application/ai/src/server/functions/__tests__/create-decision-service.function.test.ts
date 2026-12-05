/**
 * Stackra file contract:
 * Purpose: unit tests of the decision service (STA-3319): a parked run's decision carries its approval id as token,
 *          its preview and an expiry 900 seconds out; a press is accepted once, by the asker for an `approval` and by a
 *          named approver other than the asker for a `named_approval`, from an accepted press source, before the
 *          expiry, while the run is still parked and the arguments and preview unchanged; `change` carries its note;
 *          the server resumes an approved run, tells the model a rejection, runs a change's edit request next, and
 *          refuses a second press of the same card.
 * Boundary: test only; a real `AgentRuntime` on the memory stores and AI SDK's mock model parks the run.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 23 and 24, amendment of 2026-12-05).
 */
import { describe, expect, it } from "@stackra/testing";

import { createDecisionService } from "#server/functions/create-decision-service.function";
import { kit } from "#server/functions/__tests__/assistant-server.fixture";

const {
  AGENT,
  CONFIG,
  HUMAN,
  OTHER,
  cookieSocket,
  generatedCall,
  generatedText,
  runtimeOf,
  serverOf,
  streamedCall,
  streamedText,
} = kit;

/** A run parked on `apr_1`, and a decision service over the same stores. */
async function parked(policy?: Parameters<typeof createDecisionService>[0]["policy"]) {
  const parts = runtimeOf([], [generatedCall("call_1"), generatedText("Done.")]);
  const reply = await parts.runtime.prompt(AGENT, "Send the letter", { actor: HUMAN });
  const run = await parts.runs.get(reply.runId);
  const service = createDecisionService({
    runs: parts.runs,
    conversations: parts.conversations,
    clock: parts.clock,
    configOf: () => CONFIG.server,
    policy,
    store: parts.decisionStore,
  });
  if (run === undefined || reply.pending === undefined) throw new Error("not parked");
  return { ...parts, service, run, pending: reply.pending };
}

const isState = (frame: { type: string }) => frame.type === "state";

const approve = (presser = HUMAN) =>
  ({ token: "apr_1", decision: "approve", presser: { actor: presser }, source: "in_app" }) as const;

describe(createDecisionService, () => {
  it("issues the run approval id as token, bound and expiring after the configured lifetime", async () => {
    const { service, run, pending } = await parked({
      preview: () => ({ title: "Send the letter", lines: ["To: client"] }),
      undoable: () => true,
    });
    const request = await service.issue(run, pending);
    expect(request).toEqual({
      kind: "approval",
      token: "apr_1",
      expiresAt: "2026-12-05T09:15:00.000Z",
      preview: { title: "Send the letter", lines: ["To: client"] },
      undoable: true,
    });
    expect(await service.issue(run, pending)).toBe(request);
    expect(await service.open(run.conversationId)).toEqual([request]);
  });

  it("accepts the asker's press once, and refuses another person, an unaccepted source or a late press", async () => {
    const { service, run, pending, clock } = await parked();
    await service.issue(run, pending);
    expect(await service.press({ ...approve(OTHER) })).toEqual({ ok: false, code: "forbidden" });
    expect(await service.press({ ...approve(), source: "push" })).toEqual({
      ok: false,
      code: "forbidden",
    });
    expect(await service.press({ ...approve(), token: "apr_unknown" })).toEqual({
      ok: false,
      code: "decision_expired",
    });
    clock.at = new Date(clock.at.getTime() + 900_000);
    expect(await service.press(approve())).toEqual({ ok: false, code: "decision_expired" });
    clock.at = new Date(clock.at.getTime() - 1000);
    const [first, second] = await Promise.all([service.press(approve()), service.press(approve())]);
    expect(first).toEqual({ ok: true, threadId: run.conversationId, runId: run.id, granted: true });
    expect(second).toEqual({ ok: false, code: "busy" });
    expect(await service.press(approve())).toEqual({ ok: false, code: "decision_used" });
    expect(await service.open(run.conversationId)).toEqual([]);
  });

  it("lets only a named approver other than the asker press a named approval", async () => {
    const { service, run, pending } = await parked({ approversOf: () => [OTHER.id, HUMAN.id] });
    expect((await service.issue(run, pending)).kind).toBe("named_approval");
    expect(await service.press(approve(HUMAN))).toEqual({ ok: false, code: "forbidden" });
    expect((await service.press(approve(OTHER))).ok).toBe(true);
  });

  it("refuses a press once the preview or the run changed under the token", async () => {
    let title = "Send the letter";
    const changing = await parked({ preview: () => ({ title, lines: [] }) });
    await changing.service.issue(changing.run, changing.pending);
    title = "Send another letter";
    expect(await changing.service.press(approve())).toEqual({ ok: false, code: "forbidden" });
    const resumed = await parked();
    await resumed.service.issue(resumed.run, resumed.pending);
    await resumed.runtime.resume(resumed.run.id, { approvalId: "apr_1", granted: false });
    expect(await resumed.service.press(approve())).toEqual({ ok: false, code: "decision_used" });
  });

  it("carries a change's note and resumes it as a denial", async () => {
    const { service, run, pending } = await parked();
    await service.issue(run, pending);
    expect(
      await service.press({ ...approve(), decision: "change", note: "Send it on Monday" }),
    ).toMatchObject({ ok: true, granted: false, change: "Send it on Monday" });
  });
});

describe("createAssistantServer decisions", () => {
  const hello = { type: "hello", threadId: null } as const;
  const send = {
    type: "send",
    clientId: "c1",
    text: "Send it",
    attachments: [],
    mode: "ask",
  } as const;

  it("ends a parked run with its decision, resumes it on approve and refuses a second press", async () => {
    const { server, dispatcher } = await serverOf([streamedCall("call_1")], {}, [
      generatedText("Sent."),
    ]);
    const { socket, send: write } = cookieSocket(server);
    await write(hello);
    await write(send);
    await socket.waitFor(isState);
    const parkedState = socket.of("state")[0]?.state;
    expect(parkedState).toMatchObject({
      status: "waiting_approval",
      decisions: [{ token: "apr_1" }],
    });
    expect(socket.of("chunk").some((frame) => frame.chunk.type === "tool-approval-request")).toBe(
      true,
    );
    await write({ type: "decide", token: "apr_1", decision: "approve" });
    await socket.waitFor((frame) => frame.type === "state" && frame.state.status === "completed");
    expect(dispatcher.calls.at(-1)?.approvalId).toBe("apr_1");
    expect(
      socket
        .of("chunk")
        .some((frame) => frame.chunk.type === "text-delta" && frame.chunk.delta === "Sent."),
    ).toBe(true);
    await write({ type: "decide", token: "apr_1", decision: "approve" });
    expect(socket.of("refused").at(-1)).toEqual({
      type: "refused",
      code: "decision_used",
      ref: "apr_1",
    });
  });

  it("runs a change's edit request as the next turn", async () => {
    const { server, conversations } = await serverOf(
      [streamedCall("call_1"), streamedText("Monday it is.")],
      {},
      [generatedText("Not sent.")],
    );
    const { socket, send: write } = cookieSocket(server);
    await write(hello);
    await write(send);
    await socket.waitFor(isState);
    await write({ type: "decide", token: "apr_1", decision: "change", note: "Send it on Monday" });
    await socket.waitFor(() => socket.of("state").length === 3);
    const threadId = socket.of("ready")[0]?.threadId ?? "";
    const messages = await conversations.messages(threadId);
    expect(
      messages.some(
        (message) => message.role === "user" && message.content === "Send it on Monday",
      ),
    ).toBe(true);
  });

  it("takes a named approver's press from another surface, never the asker's", async () => {
    const { server } = await serverOf(
      [streamedCall("call_1")],
      { decisions: { approversOf: () => [OTHER.id] } },
      [generatedText("Sent.")],
    );
    const { socket, send: write } = cookieSocket(server);
    await write(hello);
    await write(send);
    await socket.waitFor(isState);
    expect(socket.of("state")[0]?.state.decisions[0]?.kind).toBe("named_approval");
    await write({ type: "decide", token: "apr_1", decision: "approve" });
    expect(socket.of("refused").at(-1)).toMatchObject({ code: "forbidden", ref: "apr_1" });
    expect(
      await server.decide({
        token: "apr_1",
        decision: "approve",
        presser: { actor: OTHER },
        source: "in_app",
      }),
    ).toBeUndefined();
    await socket.waitFor((frame) => frame.type === "state" && frame.state.status === "completed");
  });
});
