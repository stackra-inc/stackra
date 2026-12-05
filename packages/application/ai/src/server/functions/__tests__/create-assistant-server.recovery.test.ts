/**
 * Stackra file contract:
 * Purpose: tests of the server review fixes: a press on a second instance over the shared stores resumes the run and
 *          a second press anywhere is used; after a restart a reconnect shows the parked decision again with its first
 *          expiry and its press resumes the run; only the asker may `change`; a thread of another scope is not found;
 *          a revoked session closes at its next write; a same-origin cookie SSE stream opens without `Origin` while its
 *          writes still need one; a busy thread refuses an outside press; a rotated ticket key still verifies; a ticket
 *          connection cannot widen its thread.
 * Boundary: test only; memory stores shared between server instances, AI SDK's mock model.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 11, 23, 24 and 28, amendment of 2026-12-05).
 */
import { describe, expect, it } from "@stackra/testing";

import { MemoryDecisionStoreDriver } from "#core/drivers/memory-decision-store.driver";
import { MemoryThreadStoreDriver } from "#core/drivers/memory-thread-store.driver";
import { createAssistantServer } from "#server/functions/create-assistant-server.function";
import { createTicketSigner } from "#server/functions/create-ticket-signer.function";
import { kit } from "#server/functions/__tests__/assistant-server.fixture";

const {
  FakeSocket,
  HUMAN,
  NOW,
  ORIGIN,
  OTHER,
  cookieSocket,
  generatedText,
  memoryClaim,
  serverOf,
  streamedCall,
  streamedText,
  ticketKey,
} = kit;

const hello = { type: "hello", threadId: null } as const;
const send = (clientId: string, text = "Send it") => ({
  type: "send",
  clientId,
  text,
  attachments: [],
  mode: "ask",
});
const approve = (actor = HUMAN, decision: "approve" | "change" = "approve") =>
  ({ token: "apr_1", decision, note: "Monday", presser: { actor }, source: "in_app" }) as const;

/** A first server with a run parked on `apr_1`, and its thread. */
async function parked(overrides: Parameters<typeof serverOf>[1] = {}) {
  const built = await serverOf([streamedCall("call_1")], overrides, [
    generatedText("Sent."),
    generatedText("Sent."),
  ]);
  const { socket, send: write } = cookieSocket(built.server);
  await write(hello);
  await write(send("c1"));
  await socket.waitFor((frame) => frame.type === "state");
  return { ...built, socket, threadId: socket.of("ready")[0]?.threadId ?? "" };
}

describe("createAssistantServer recovery", () => {
  it("resumes from a press on a second instance and refuses a second press anywhere", async () => {
    const first = await parked();
    const replica = createAssistantServer({
      ...first.options,
      threads: new MemoryThreadStoreDriver(),
    });
    expect(await replica.decide(approve())).toBeUndefined();
    await expect.poll(() => first.dispatcher.calls.at(-1)?.approvalId).toBe("apr_1");
    expect(await first.server.decide(approve())).toBe("decision_used");
  });

  it("shows a parked decision again after a restart, with its first expiry, and its press resumes the run", async () => {
    const first = await parked();
    const issued = first.socket.of("state")[0]?.state.decisions[0];
    const restarted = createAssistantServer({
      ...first.options,
      threads: new MemoryThreadStoreDriver(),
      decisionStore: new MemoryDecisionStoreDriver(),
    });
    const { socket, send: write } = cookieSocket(restarted);
    await write({ type: "hello", threadId: first.threadId, history: true });
    await socket.waitFor((frame) => frame.type === "state");
    expect(socket.of("state")[0]?.state).toMatchObject({
      status: "waiting_approval",
      decisions: [issued],
    });
    await write({ type: "decide", token: "apr_1", decision: "approve" });
    await socket.waitFor((frame) => frame.type === "state" && frame.state.status === "completed");
  });

  it("lets only the asker change a named approval; the approver approves", async () => {
    const first = await parked({ decisions: { approversOf: () => [OTHER.id] } });
    expect(await first.server.decide(approve(OTHER, "change"))).toBe("forbidden");
    expect(await first.server.decide(approve(OTHER))).toBeUndefined();
  });

  it("refuses an outside press while the thread is busy", async () => {
    // The resumed run's model step waits on a gate, so the second press always lands while the thread is busy.
    const held: { open?: (answer: unknown) => void } = {};
    const gate = new Promise<unknown>((resolve) => {
      held.open = resolve;
    });
    const built = await serverOf([streamedCall("call_1")], {}, [gate]);
    const { socket, send: write } = cookieSocket(built.server);
    await write(hello);
    await write(send("c1"));
    await socket.waitFor((frame) => frame.type === "state");
    expect(await built.server.decide(approve())).toBeUndefined();
    expect(await built.server.decide(approve())).toBe("busy");
    held.open?.(generatedText("Sent."));
    await socket.waitFor((frame) => frame.type === "state" && frame.state.status === "completed");
  });
});

describe("createAssistantServer callers", () => {
  it("answers a thread of another scope as missing, on the socket and on SSE", async () => {
    const { server, conversations } = await serverOf([]);
    const elsewhere = await conversations.open({
      agent: "kit_assistant",
      principalId: HUMAN.id,
      scopeId: "scp_2",
    });
    const { socket, send: write } = cookieSocket(server);
    await write({ type: "hello", threadId: elsewhere.id });
    expect(socket.closedWith).toBe(4404);
    const request = new Request(`https://app.example.com/sse?threadId=${elsewhere.id}`);
    expect((await server.sse(request, { caller: { actor: HUMAN }, origin: ORIGIN })).status).toBe(
      404,
    );
  });

  it("closes a revoked session at its next write", async () => {
    let valid = true;
    const { server } = await serverOf([streamedText("A")], {
      revalidate: async (caller) => (valid ? caller : undefined),
      revalidateMs: 0,
    });
    const { socket, send: write } = cookieSocket(server);
    await write(hello);
    expect(socket.of("ready")).toHaveLength(1);
    valid = false;
    await write(send("c1", "Hi"));
    expect(socket.closedWith).toBe(4401);
  });

  it("opens a same-origin cookie SSE stream without Origin, while its writes still need one", async () => {
    const { server } = await serverOf([]);
    const opened = await server.sse(
      new Request("https://app.example.com/sse?threadId=", {
        headers: { "sec-fetch-site": "same-origin" },
      }),
      { caller: { actor: HUMAN } },
    );
    expect(opened.status).toBe(200);
    const reader = (opened.body as ReadableStream<Uint8Array>).getReader();
    const first = new TextDecoder().decode((await reader.read()).value);
    const { streamId, threadId } = JSON.parse(first.slice(6, first.indexOf("\n"))) as {
      streamId: string;
      threadId: string;
    };
    const post = (origin?: string) =>
      server.sse(
        new Request("https://app.example.com/sse", {
          method: "POST",
          headers: { "x-assistant-stream": streamId },
          body: JSON.stringify({ type: "hello", threadId }),
        }),
        { caller: { actor: HUMAN }, ...(origin === undefined ? {} : { origin }) },
      );
    expect((await post()).status).toBe(403);
    expect((await post(ORIGIN)).status).toBe(202);
    const crossSite = await server.sse(
      new Request("https://app.example.com/sse?threadId=", {
        headers: { "sec-fetch-site": "cross-site" },
      }),
      { caller: { actor: HUMAN } },
    );
    expect(crossSite.status).toBe(401);
    await reader.cancel();
  });
});

describe("tickets", () => {
  it("verifies a ticket of the previous key during a rotation", async () => {
    const old = await ticketKey();
    const before = createTicketSigner({ key: old, kid: "k1", claim: memoryClaim() }, () => NOW);
    const ticket = await before.mint({ actor: HUMAN }, null);
    const after = createTicketSigner(
      {
        key: await ticketKey(),
        kid: "k2",
        previous: [{ kid: "k1", key: old }],
        claim: memoryClaim(),
      },
      () => NOW,
    );
    expect(await after.redeem(ticket, null)).toEqual({ actor: HUMAN });
    const unknown = createTicketSigner(
      { key: await ticketKey(), kid: "k3", claim: memoryClaim() },
      () => NOW,
    );
    expect(await unknown.redeem(await before.mint({ actor: HUMAN }, null), null)).toBeUndefined();
  });

  it("does not let a ticket connection widen its thread with a second hello", async () => {
    const { server, conversations } = await serverOf([]);
    const other = await conversations.open({ agent: "kit_assistant", principalId: HUMAN.id });
    const socket = new FakeSocket();
    const connection = server.accept(socket, {});
    const ticket = await server.mintTicket({ actor: HUMAN }, null);
    await connection.receive(JSON.stringify({ ...hello, ticket }));
    expect(socket.of("ready")).toHaveLength(1);
    await connection.receive(JSON.stringify({ type: "hello", threadId: other.id }));
    expect(socket.closedWith).toBe(4403);
  });
});
