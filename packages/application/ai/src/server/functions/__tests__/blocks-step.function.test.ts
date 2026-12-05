/**
 * Stackra file contract:
 * Purpose: unit tests of the answer path (STA-3320): `resolveBlocks` fills references from tool outputs, turns record
 *          ids into handles and refuses what it cannot resolve; `createRecordHandles` gives stable handles; `blocksStep`
 *          sends a checked document, refuses one with no validator bound (fail closed), with validator problems, too
 *          many blocks, a bad draft or a second document; `outputCheckStep` hides foreign ids and special words even
 *          across deltas and drops hidden reasoning; the server sends the resolved document through its validator and
 *          maps a handle back for the thread's owner only.
 * Boundary: test only. The server test uses a stand-in runtime whose stream carries a `data-blocks` draft.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 22 and 28, amendment of 2026-12-05).
 */
import { Driver } from "@stackra/container";
import { describe, expect, it } from "@stackra/testing";
import type { UIMessageChunk } from "ai";

import { AnswerValidator } from "#contracts/ports/answer-validator.port";
import type { AnswerProblem } from "#contracts/types/answer-problem.type";
import type { BlocksPart } from "#contracts/wire/blocks-part.type";
import type { AgentRuntime } from "#core/services/agent-runtime.service";
import { blocksStep } from "#server/functions/blocks-step.function";
import { createRecordHandles } from "#server/functions/create-record-handles.function";
import { outputCheckStep } from "#server/functions/output-check-step.function";
import { resolveBlocks } from "#server/functions/resolve-blocks.function";
import { kit } from "#server/functions/__tests__/assistant-server.fixture";

const { HUMAN, OTHER, cookieSocket, serverOf } = kit;

/** A validator answering `problems` for every document. */
class Validator extends Driver(AnswerValidator) {
  readonly seen: BlocksPart[] = [];

  private readonly problems: readonly AnswerProblem[];

  constructor(problems: readonly AnswerProblem[] = []) {
    super();
    this.problems = problems;
  }

  validate(part: BlocksPart): readonly AnswerProblem[] {
    this.seen.push(part);
    return this.problems;
  }
}

const kpi = (value: unknown): BlocksPart =>
  ({
    v: 1,
    catalogue: "1.0",
    blocks: [{ block: "answer.kpi", props: { label: "Revenue", value } }],
  }) as BlocksPart;

const output: UIMessageChunk = {
  type: "tool-output-available",
  toolCallId: "call_1",
  output: { total: 1250, customer: "cus_8h3k2m9q", name: "Acme" },
};

const stepOf = (validator?: AnswerValidator, perAnswer = 6) =>
  blocksStep({
    runId: "airun_1",
    validator,
    allowed: ["answer.kpi"],
    perAnswer,
    handles: createRecordHandles(),
    now: () => new Date("2026-12-05T09:00:00.000Z"),
  });

const codesOf = (chunks: readonly UIMessageChunk[]) =>
  chunks.flatMap((chunk) =>
    chunk.type === "data-run-event"
      ? [(chunk.data as { data: { codes: string[] } }).data.codes]
      : [],
  );

/** A stream of `chunks`. */
const streamOf = (chunks: readonly UIMessageChunk[]): ReadableStream<UIMessageChunk> =>
  new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  });

/** A runtime stand-in whose one run streams a tool output and a `data-blocks` draft. */
const runtimeWithBlocks = (draft: BlocksPart) =>
  ({
    stream: async (_agent: unknown, _text: string, call: { conversationId: string }) => ({
      runId: "airun_blocks",
      conversationId: call.conversationId,
      textStream: [],
      guarded: false,
      uiStream: streamOf([
        { type: "start", messageId: "airun_blocks" },
        output,
        { type: "data-blocks", data: draft },
        { type: "finish" },
      ]),
      reply: Promise.resolve({
        runId: "airun_blocks",
        conversationId: call.conversationId,
        status: "completed",
        text: "",
      }),
    }),
  }) as unknown as AgentRuntime;

const ask = async (overrides: Parameters<typeof serverOf>[1]) => {
  const built = await serverOf([], overrides);
  const { socket, send } = cookieSocket(built.server);
  await send({ type: "hello", threadId: null });
  await send({ type: "send", clientId: "c1", text: "Revenue?", attachments: [], mode: "ask" });
  await socket.waitFor((frame) => frame.type === "state");
  return { ...built, socket, threadId: socket.of("ready")[0]?.threadId ?? "" };
};

describe(resolveBlocks, () => {
  it("fills references from tool outputs and turns record ids into handles", () => {
    const handles = createRecordHandles();
    const outputs = new Map<string, unknown>([
      ["call_1", { rows: [{ total: 7 }], customer: "cus_8h3k2m9q" }],
    ]);
    const resolved = resolveBlocks(
      {
        v: 1,
        catalogue: "1.0",
        blocks: [
          {
            block: "answer.kpi",
            props: { label: "Total", value: { ref: { call: "call_1", path: "rows.0.total" } } },
            children: [
              {
                block: "answer.kpi",
                props: { label: "Who", value: { ref: { call: "call_1", path: "customer" } } },
              },
            ],
          },
        ],
      },
      outputs,
      handles,
    );
    expect(resolved.problems).toEqual([]);
    expect(resolved.part.blocks[0]?.props?.["value"]).toBe(7);
    expect(resolved.part.blocks[0]?.children?.[0]?.props?.["value"]).toBe("r1");
    expect(handles.idOf("r1")).toBe("cus_8h3k2m9q");
  });

  it("refuses a missing call or path, an object, a long text, the prototype and an unknown handle", () => {
    const outputs = new Map<string, unknown>([
      ["call_1", { nested: { a: 1 }, long: "x".repeat(501) }],
    ]);
    const refs = [
      "nope.path",
      "call_1:nested",
      "call_1:long",
      "call_1:__proto__",
      "call_1:missing",
    ];
    for (const each of refs) {
      const [call, path] = each.includes(":") ? each.split(":") : ["nope", "path"];
      const { problems } = resolveBlocks(
        kpi({ ref: { call, path } }),
        outputs,
        createRecordHandles(),
      );
      expect(problems).toEqual([{ path: "0", code: "unresolved_ref", block: "answer.kpi" }]);
    }
    const listed = resolveBlocks(
      {
        v: 1,
        catalogue: "1.0",
        blocks: [{ block: "answer.record_list", props: { items: [{ handle: "r9", title: "A" }] } }],
      },
      outputs,
      createRecordHandles(),
    );
    expect(listed.problems).toEqual([
      { path: "0", code: "unknown_handle", block: "answer.record_list" },
    ]);
  });
});

describe(createRecordHandles, () => {
  it("gives each id one stable handle", () => {
    const handles = createRecordHandles();
    expect(handles.handleFor("ord_1a2b3c")).toBe("r1");
    expect(handles.handleFor("ord_4d5e6f")).toBe("r2");
    expect(handles.handleFor("ord_1a2b3c")).toBe("r1");
    expect(handles.idOf("r2")).toBe("ord_4d5e6f");
    expect(handles.idOf("r3")).toBeUndefined();
  });
});

describe(blocksStep, () => {
  it("refuses every document when no validator is bound", async () => {
    const step = stepOf(undefined);
    await step.transform(output);
    const out = await step.transform({
      type: "data-blocks",
      data: kpi({ ref: { call: "call_1", path: "total" } }),
    });
    expect(codesOf(out)).toEqual([["no_validator"]]);
  });

  it("sends the resolved document the validator passes, once per answer", async () => {
    const validator = new Validator();
    const step = stepOf(validator);
    await step.transform(output);
    const out = await step.transform({
      type: "data-blocks",
      data: kpi({ ref: { call: "call_1", path: "total" } }),
    });
    expect(out).toEqual([{ type: "data-blocks", data: kpi(1250) }]);
    expect(validator.seen).toEqual([kpi(1250)]);
    const second = await step.transform({ type: "data-blocks", data: kpi(1) });
    expect(codesOf(second)).toEqual([["one_document_per_answer"]]);
  });

  it("refuses validator problems, too many blocks, a bad draft and an unresolved reference", async () => {
    const failing = stepOf(new Validator([{ path: "0", code: "kind_not_allowed" }]));
    expect(codesOf(await failing.transform({ type: "data-blocks", data: kpi(1) }))).toEqual([
      ["kind_not_allowed"],
    ]);
    const small = stepOf(new Validator(), 0);
    expect(codesOf(await small.transform({ type: "data-blocks", data: kpi(1) }))).toEqual([
      ["too_many_blocks"],
    ]);
    const bad = stepOf(new Validator());
    expect(codesOf(await bad.transform({ type: "data-blocks", data: { v: 2 } }))).toEqual([
      ["invalid_document"],
    ]);
    const unresolved = stepOf(new Validator());
    const out = await unresolved.transform({
      type: "data-blocks",
      data: kpi({ ref: { call: "call_9", path: "x" } }),
    });
    expect(codesOf(out)).toEqual([["unresolved_ref"]]);
  });
});

describe(outputCheckStep, () => {
  it("hides foreign ids and special words across deltas, and drops hidden reasoning", async () => {
    const step = outputCheckStep({
      checks: ["foreign_ids", "special_words"],
      specialWords: ["secret plan"],
      knownIds: new Set(["ord_1a2b3c"]),
      hideReasoning: true,
    });
    const chunks: UIMessageChunk[] = [
      output,
      { type: "reasoning-start", id: "r" },
      { type: "text-start", id: "t" },
      { type: "text-delta", id: "t", delta: "Order ord_1a2b3c for cus_8h3k" },
      { type: "text-delta", id: "t", delta: "2m9q, not usr_9z9z9z9z. The secret " },
      { type: "text-delta", id: "t", delta: "plan stays." },
      { type: "text-end", id: "t" },
    ];
    const out: UIMessageChunk[] = [];
    for (const chunk of chunks) out.push(...(await step.transform(chunk)));
    expect(out.map((chunk) => chunk.type)).toEqual([
      "tool-output-available",
      "text-start",
      "text-delta",
      "text-end",
    ]);
    expect(out[2]).toEqual({
      type: "text-delta",
      id: "t",
      delta: "Order ord_1a2b3c for cus_8h3k2m9q, not [id]. The […] stays.",
    });
  });

  it("passes text through untouched with no check on, and releases held text at the end", async () => {
    const off = outputCheckStep({
      checks: [],
      specialWords: [],
      knownIds: new Set(),
      hideReasoning: false,
    });
    expect(
      await off.transform({ type: "text-delta", id: "t", delta: "usr_9z9z9z9z" }),
    ).toHaveLength(1);
    const on = outputCheckStep({
      checks: ["foreign_ids"],
      specialWords: [],
      knownIds: new Set(),
      hideReasoning: false,
    });
    await on.transform({ type: "text-start", id: "t" });
    await on.transform({ type: "text-delta", id: "t", delta: "usr_9z9z9z9z" });
    expect(await on.flush?.()).toEqual([{ type: "text-delta", id: "t", delta: "[id]" }]);
  });
});

describe("createAssistantServer answers", () => {
  it("sends the resolved document through the bound validator, and maps its handle back for the owner only", async () => {
    const draft = kpi({ ref: { call: "call_1", path: "customer" } });
    const { socket, server, threadId } = await ask({
      runtime: runtimeWithBlocks(draft),
      validator: new Validator(),
    });
    const blocks = socket.of("chunk").find((frame) => frame.chunk.type === "data-blocks");
    expect(blocks?.chunk).toEqual({ type: "data-blocks", data: kpi("r1") });
    expect(await server.record({ actor: HUMAN }, threadId, "r1")).toBe("cus_8h3k2m9q");
    expect(await server.record({ actor: OTHER }, threadId, "r1")).toBeUndefined();
  });

  it("refuses the document when no validator is bound", async () => {
    const { socket } = await ask({ runtime: runtimeWithBlocks(kpi(5)) });
    expect(socket.of("chunk").some((frame) => frame.chunk.type === "data-blocks")).toBe(false);
    expect(codesOf(socket.of("chunk").map((frame) => frame.chunk))).toEqual([["no_validator"]]);
  });
});
