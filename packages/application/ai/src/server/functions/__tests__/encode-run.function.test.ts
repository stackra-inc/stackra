/**
 * Stackra file contract:
 * Purpose: unit tests of the envelope encoder and its helpers: `encodeRun` passes chunks through the steps in order,
 *          drops what the wire refuses and adds each step's closing chunks; `askLimitStep` keeps the `ask_user` limits;
 *          `createThreadHub` stores then broadcasts in `seq` order; `historyOf` builds the turns; `replyChunks` frames
 *          a settled answer; `OfferedToolDispatcherDriver` offers and runs only allowed tools.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 10, 11, 12 and 28).
 */
import { describe, expect, it } from "@stackra/testing";
import type { UIMessageChunk } from "ai";

import { MemoryThreadStoreDriver } from "#core/drivers/memory-thread-store.driver";
import { OfferedToolDispatcherDriver } from "#server/drivers/offered-tool-dispatcher.driver";
import { askLimitStep } from "#server/functions/ask-limit-step.function";
import { createThreadHub } from "#server/functions/create-thread-hub.function";
import { encodeRun } from "#server/functions/encode-run.function";
import { historyOf } from "#server/functions/history-of.function";
import { replyChunks } from "#server/functions/reply-chunks.function";
import { kit } from "#server/functions/__tests__/assistant-server.fixture";

const { Dispatcher, HUMAN } = kit;

const ask = (askId: string, options = 2): UIMessageChunk =>
  ({
    type: "data-ask",
    data: {
      askId,
      question: "Which?",
      mode: "single",
      options: Array.from({ length: options }, (_, index) => ({
        value: `v${index}`,
        label: `L${index}`,
      })),
    },
  }) as UIMessageChunk;

describe(encodeRun, () => {
  it("runs the steps in order, drops what the wire refuses and flushes", async () => {
    const out: UIMessageChunk[] = [];
    const result = await encodeRun(
      [
        { type: "text-start", id: "t" },
        { type: "data-unknown", data: {} } as never,
        { type: "finish" },
      ],
      [
        { transform: (chunk) => [chunk], flush: () => [{ type: "text-end", id: "t" }] },
        { transform: (chunk) => (chunk.type === "finish" ? [] : [chunk]) },
      ],
      async (chunk) => out.push(chunk),
    );
    expect(out.map((chunk) => chunk.type)).toEqual(["text-start", "text-end"]);
    expect(result).toEqual({ published: 2, dropped: 1 });
  });

  it("keeps the ask_user limits and records the asks it passed", async () => {
    const asked = new Set<string>();
    const step = askLimitStep(
      { maxPerTurn: 1, maxOptions: 3 },
      asked,
      "airun_1",
      () => new Date(0),
    );
    expect(step.transform(ask("a1", 4))).toMatchObject([{ type: "data-run-event" }]);
    expect(step.transform(ask("a2"))).toHaveLength(1);
    expect(step.transform(ask("a3"))).toMatchObject([{ type: "data-run-event" }]);
    expect([...asked]).toEqual(["a2"]);
  });
});

describe(createThreadHub, () => {
  it("stores, then broadcasts in seq order", async () => {
    const hub = createThreadHub(new MemoryThreadStoreDriver());
    const heard: number[] = [];
    const stop = hub.listen("cnv_1", (message) => heard.push(message.seq));
    await Promise.all(
      ["r1", "r2", "r3"].map((runId) =>
        hub.publish("cnv_1", { type: "state", state: { runId, status: "running", decisions: [] } }),
      ),
    );
    stop();
    await hub.publish("cnv_1", {
      type: "state",
      state: { runId: "r4", status: "running", decisions: [] },
    });
    expect(heard).toEqual([1, 2, 3]);
  });
});

describe(historyOf, () => {
  it("keeps user and assistant text as turns, the last ones first cut", () => {
    const turns = historyOf(
      [
        { role: "system", content: "rules" },
        { role: "user", content: "Q1" },
        { role: "assistant", content: [{ type: "text", text: "A1" }] },
        { role: "tool", content: [] },
        { role: "user", content: [{ type: "text", text: "Q2" }] },
      ],
      2,
    );
    expect(turns).toEqual([
      { id: "m2", role: "assistant", text: "A1" },
      { id: "m4", role: "user", text: "Q2" },
    ]);
    expect(historyOf([{ role: "user", content: "Q" }], 0)).toEqual([]);
  });
});

describe(replyChunks, () => {
  it("frames a settled answer, and an empty one without a text part", () => {
    expect(replyChunks("run_1", "Done").map((chunk) => chunk.type)).toEqual([
      "start",
      "text-start",
      "text-delta",
      "text-end",
      "finish",
    ]);
    expect(replyChunks("run_1", "")).toHaveLength(2);
  });
});

describe(OfferedToolDispatcherDriver, () => {
  it("offers and runs only the allowed tools", async () => {
    const inner = new Dispatcher();
    const listing = { actor: HUMAN };
    const call = { actor: HUMAN, runId: "r", toolCallId: "t", idempotencyKey: "r:t" };
    const allowed = new OfferedToolDispatcherDriver(inner, { allow: ["legal.letter.send"] });
    expect((await allowed.tools([], listing)).map((tool) => tool.action)).toEqual([
      "legal.letter.send@1",
    ]);
    const none = new OfferedToolDispatcherDriver(inner, { allow: [] });
    expect(await none.tools([], listing)).toEqual([]);
    expect(await none.call(inner.tool, {}, call)).toEqual({
      outcome: "refused",
      code: "tool_not_offered",
    });
    expect(inner.calls).toHaveLength(0);
    expect((await allowed.call(inner.tool, {}, call)).outcome).toBe("approval_required");
  });
});
