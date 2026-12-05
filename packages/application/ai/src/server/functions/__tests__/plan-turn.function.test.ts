/**
 * Stackra file contract:
 * Purpose: unit tests of the checks before the model call (STA-3321): `planTurn` sends a fixed answer in the person's
 *          locale, hands off and refuses the configured topics and keeps to an allow-list; `scopeOf` and `scopeStep`
 *          put the scope line before `finish`; the page line carries only re-checked ids and leaves the history; the
 *          server answers fixed, refused and hand-off topics without calling the model, re-checks the page context
 *          before each turn and adds the scope line under an approved write.
 * Boundary: test only; AI SDK's mock model, memory stores, a stand-in hand-off target and page sources.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 10, 17, 28 and 31); ADR 0490 (decision 5).
 */
import { Driver } from "@stackra/container";
import { describe, expect, it } from "@stackra/testing";

import { HandoffTarget } from "#contracts/ports/handoff-target.port";
import type { HandoffRequest } from "#contracts/types/handoff-request.type";
import type { AssistantConfig } from "#contracts/config/assistant-config.type";
import type { PageContextSources } from "#core/types/page-context-sources.type";
import { pageContextLine } from "#server/functions/page-context-line.function";
import { planTurn } from "#server/functions/plan-turn.function";
import { scopeOf } from "#server/functions/scope-of.function";
import { scopeStep } from "#server/functions/scope-step.function";
import { withoutPageContext } from "#server/functions/without-page-context.function";
import { kit } from "#server/functions/__tests__/assistant-server.fixture";

const { CONFIG, cookieSocket, generatedText, serverOf, streamedCall, streamedText } = kit;

/** The kit configuration with persona topics and one fixed answer. */
const PERSONA: AssistantConfig = {
  ...CONFIG,
  server: {
    ...CONFIG.server,
    persona: {
      ...CONFIG.server.persona,
      fixedAnswers: [
        {
          match: "opening_hours",
          answer: { en: "We open at nine.", ar: "نفتح في التاسعة." },
          sources: ["https://example.com/hours"],
        },
      ],
      topics: { refuse: ["medical"], handoff: ["billing_dispute"] },
    },
  },
};

const INTENTS = [
  { key: "opening_hours", phrases: ["when do you open"] },
  { key: "medical", phrases: ["diagnose me"] },
  { key: "billing_dispute", phrases: ["dispute my bill"] },
  { key: "orders", phrases: ["my orders"] },
];

/** Records each hand-off. */
class Handoff extends Driver(HandoffTarget) {
  readonly requests: HandoffRequest[] = [];

  async handoff(request: HandoffRequest): Promise<{ readonly accepted: boolean }> {
    this.requests.push(request);
    return { accepted: true };
  }
}

const hello = { type: "hello", threadId: null } as const;
const send = (text: string, clientId = "c1") => ({
  type: "send",
  clientId,
  text,
  attachments: [],
  mode: "ask",
});

describe(planTurn, () => {
  it("answers, hands off, refuses or runs the model by the request's intent", async () => {
    const options = { config: PERSONA, intents: INTENTS };
    expect(await planTurn("when do you open", { ...options, locale: "ar-EG" })).toEqual({
      kind: "fixed",
      text: "نفتح في التاسعة.",
      sources: ["https://example.com/hours"],
    });
    expect(await planTurn("when do you open", { ...options, locale: "fr" })).toMatchObject({
      text: "We open at nine.",
    });
    expect(await planTurn("dispute my bill", options)).toEqual({
      kind: "handoff",
      intent: "billing_dispute",
    });
    expect(await planTurn("diagnose me", options)).toEqual({ kind: "refuse", intent: "medical" });
    expect(await planTurn("my orders", options)).toEqual({ kind: "model" });
    expect(await planTurn("anything", { config: PERSONA })).toEqual({ kind: "model" });
  });

  it("keeps to an allow-list of topics", async () => {
    const config = {
      ...PERSONA,
      server: {
        ...PERSONA.server,
        persona: {
          ...PERSONA.server.persona,
          topics: { ...PERSONA.server.persona.topics, allowed: ["orders"] },
        },
      },
    };
    expect(await planTurn("my orders", { config, intents: INTENTS })).toEqual({ kind: "model" });
    expect(await planTurn("tell me a joke", { config, intents: INTENTS })).toEqual({
      kind: "refuse",
      intent: undefined,
    });
  });
});

describe(scopeOf, () => {
  it("lists what the run read, wrote and did not do, each tool once", () => {
    const at = new Date();
    const call = (tool: string, outcome: string) =>
      ({ runId: "r", toolCallId: tool, tool, inputHash: "h", outcome, at }) as never;
    const scope = scopeOf(
      [
        call("orders.order.list@1", "ok"),
        call("orders.order.list@1", "ok"),
        call("legal.letter.send@1", "approval_required"),
        call("legal.letter.send@1", "ok"),
        call("crm.note.add@1", "refused"),
      ],
      [
        {
          approvalId: "a",
          runId: "r",
          toolCallId: "t",
          tool: "legal.letter.send@1",
          status: "granted",
          at,
        },
      ],
      (tool) => (tool === "legal.letter.send" ? "Sent the letter" : tool),
    );
    expect(scope).toEqual({
      checked: ["orders.order.list"],
      notChecked: ["crm.note.add"],
      changed: ["Sent the letter"],
    });
  });
});

describe(scopeStep, () => {
  it("puts the scope line right before finish, and nothing when it is empty", async () => {
    const full = scopeStep(async () => ({ checked: ["Orders"], notChecked: [], changed: [] }));
    expect(await full.transform({ type: "text-start", id: "t" })).toHaveLength(1);
    expect((await full.transform({ type: "finish" })).map((chunk) => chunk.type)).toEqual([
      "data-scope",
      "finish",
    ]);
    const empty = scopeStep(async () => ({ checked: [], notChecked: [], changed: [] }));
    expect(await empty.transform({ type: "finish" })).toEqual([{ type: "finish" }]);
  });
});

describe(pageContextLine, () => {
  it("names the page and its kept records, and leaves the history", () => {
    const line = pageContextLine({
      app: "console",
      route: "/orders",
      records: [{ id: "ord_1a2b3c", summary: "", facts: {} }],
    });
    expect(line).toBe("[page console/orders; records: ord_1a2b3c]\n\n");
    expect(withoutPageContext(`${line}Where is it?`)).toBe("Where is it?");
    expect(withoutPageContext("Where is it?")).toBe("Where is it?");
  });
});

describe("createAssistantServer before the model", () => {
  it("answers a fixed answer, a refused topic and a hand-off without calling the model", async () => {
    const handoff = new Handoff();
    const { server, model } = await serverOf([], { config: PERSONA, intents: INTENTS, handoff });
    const { socket, send: write } = cookieSocket(server);
    await write(hello);
    await write(send("when do you open", "c1"));
    await socket.waitFor(() => socket.of("state").length === 1);
    await write(send("diagnose me", "c2"));
    await socket.waitFor(() => socket.of("state").length === 2);
    await write(send("dispute my bill", "c3"));
    await socket.waitFor(() => socket.of("state").length === 3);
    const chunks = socket.of("chunk").map((frame) => frame.chunk);
    expect(chunks).toContainEqual(
      expect.objectContaining({ type: "text-delta", delta: "We open at nine." }),
    );
    expect(chunks).toContainEqual(
      expect.objectContaining({ type: "source-url", url: "https://example.com/hours" }),
    );
    const kinds = chunks.flatMap((chunk) =>
      chunk.type === "data-run-event" ? [(chunk.data as { kind: string }).kind] : [],
    );
    expect(kinds).toEqual(["topic_refused", "handoff"]);
    expect(handoff.requests).toEqual([
      {
        threadId: socket.of("ready")[0]?.threadId,
        principalId: "usr_1",
        reason: "billing_dispute",
      },
    ]);
    expect(model.doStreamCalls).toHaveLength(0);
  });

  it("re-checks the page context before each turn: only readable ids, nothing on a denied route", async () => {
    const sources: PageContextSources = {
      provide: async (id) => {
        if (id !== "ord_01hzx3k4m5n6p7q8r9s0t1v2w3") throw new Error("forbidden");
        return { dataClass: "order", facts: { summary: "An order", facts: { total: 5 } } };
      },
      allowList: { order: ["total"] },
      budgetTokens: 1000,
    };
    const denied = {
      ...CONFIG,
      server: { ...CONFIG.server, privacy: { ...CONFIG.server.privacy, deniedRoutes: ["/hr"] } },
    };
    const { server, conversations } = await serverOf([streamedText("A"), streamedText("B")], {
      pageSources: sources,
      config: denied,
    });
    const { socket, send: write } = cookieSocket(server);
    const page = {
      v: 1,
      locale: "en",
      app: "console",
      route: "/orders",
      params: {},
      selection: {
        ids: ["ord_01hzx3k4m5n6p7q8r9s0t1v2w3", "ord_01hzx3k4m5n6p7q8r9s0t1v2w4"],
        count: 2,
      },
    };
    await write({ ...hello, pageContext: page });
    await write(send("Where is it?", "c1"));
    await socket.waitFor(() => socket.of("state").length === 1);
    const threadId = socket.of("ready")[0]?.threadId ?? "";
    const again = cookieSocket(server);
    await again.send({ type: "hello", threadId, pageContext: { ...page, route: "/hr" } });
    await again.send(send("And now?", "c2"));
    // The replay brings the first run's state; the second is this turn's.
    await again.socket.waitFor(() => again.socket.of("state").length === 2);
    const prompts = (await conversations.messages(threadId))
      .filter((m) => m.role === "user")
      .map((m) => m.content);
    expect(prompts).toEqual([
      "[page console/orders; records: ord_01hzx3k4m5n6p7q8r9s0t1v2w3]\n\nWhere is it?",
      "And now?",
    ]);
    const history = cookieSocket(server);
    await history.send({ type: "hello", threadId, history: true });
    expect(history.socket.of("history")[0]?.turns[0]?.text).toBe("Where is it?");
  });

  it("puts the scope line under an approved write", async () => {
    const { server } = await serverOf(
      [streamedCall("call_1")],
      { toolLabels: (tool) => (tool === "legal.letter.send" ? "Sent the letter" : undefined) },
      [generatedText("Sent.")],
    );
    const { socket, send: write } = cookieSocket(server);
    await write(hello);
    await write(send("Send it"));
    await socket.waitFor(() => socket.of("state").length === 1);
    await write({ type: "decide", token: "apr_1", decision: "approve" });
    await socket.waitFor(() => socket.of("state").length === 2);
    const scopes = socket.of("chunk").filter((frame) => frame.chunk.type === "data-scope");
    expect(scopes.at(-1)?.chunk).toEqual({
      type: "data-scope",
      data: { checked: [], notChecked: [], changed: ["Sent the letter"] },
    });
  });
});
