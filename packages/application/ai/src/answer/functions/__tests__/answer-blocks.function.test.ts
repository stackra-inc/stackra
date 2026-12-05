/**
 * Stackra file contract:
 * Purpose: tests of `answerBlocks` and of `validateDocument` over catalogue v1: the map holds the nineteen catalogue
 *          classes, each of category `assistant` and kind `answer` only, joined to its contracts schema; a valid answer
 *          document has no problems; a page block inside an answer and an answer block inside a page are
 *          `kind_not_allowed`; bad props are `invalid_props`; a key outside the allow-list is `unknown_block`; an
 *          allow-list narrows the map and an unknown allowed key throws; and the wire's `AnswerNode` stays
 *          assignable to the L2 `DocumentNode`.
 * Boundary: test only; runs `validateDocument` of `@stackra/experience`, makes no model call.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 19 to 22, and the Enforcement of 1.5).
 */
import { Block, BlockCategory, validateDocument } from "@stackra/experience";
import { ExperienceKind } from "@stackra/experience/contracts";
import type { DocumentNode } from "@stackra/experience/contracts";
import { describe, expect, expectTypeOf, it } from "@stackra/testing";
import { registerSchemas, schemaOf } from "@stackra/validation";
import { z } from "zod";

import { ANSWER_BLOCK_ICONS } from "#answer/constants/answer-block-icons.constant";
import { answerBlocks } from "#answer/functions/answer-blocks.function";
import { ANSWER_CATALOGUE } from "#contracts/answer/answer-catalogue.constant";
import type { AnswerNode } from "#contracts/wire/answer-node.type";

/** A page block, as a page builder registers one. */
class HeroBlock extends Block({
  category: BlockCategory.Marketing,
  icon: ANSWER_BLOCK_ICONS.suggestions,
}) {}
registerSchemas([[HeroBlock, z.strictObject({ title: z.string() })]]);

/** A valid answer document. */
const ANSWER: readonly AnswerNode[] = [
  { id: "k", block: "answer.kpi", props: { label: "Orders", value: 42 } },
  {
    block: "answer.alert",
    props: { tone: "info", title: "All shipped" },
  },
];

describe("answerBlocks", () => {
  it("maps the nineteen catalogue keys to assistant blocks of kind answer, joined to their schemas", () => {
    const blocks = answerBlocks();
    expect([...blocks.keys()]).toEqual(Object.keys(ANSWER_CATALOGUE));
    for (const [key, type] of blocks) {
      expect(schemaOf(type)).toBe(ANSWER_CATALOGUE[key as keyof typeof ANSWER_CATALOGUE]);
    }
  });

  it("finds no problem in a valid answer document", () => {
    expect(
      validateDocument(ANSWER, { kind: ExperienceKind.Answer, blocks: answerBlocks() }),
    ).toEqual([]);
  });

  it("refuses a page block inside an answer, and an answer block inside a page", () => {
    const blocks = new Map([...answerBlocks(), ["web.hero", HeroBlock]]);
    expect(
      validateDocument([{ block: "web.hero", props: { title: "Hi" } }], {
        kind: ExperienceKind.Answer,
        blocks,
      }),
    ).toEqual([{ path: "0", code: "kind_not_allowed", block: "web.hero" }]);
    expect(validateDocument([ANSWER[0]], { kind: ExperienceKind.Page, blocks })).toEqual([
      { path: "0", code: "kind_not_allowed", block: "answer.kpi" },
    ]);
  });

  it("reports bad props and blocks outside the allow-list", () => {
    expect(
      validateDocument([{ block: "answer.kpi", props: { label: "x" } }], {
        kind: ExperienceKind.Answer,
        blocks: answerBlocks(),
      }),
    ).toEqual([{ path: "0", code: "invalid_props", block: "answer.kpi", props: ["value"] }]);
    expect(
      validateDocument(ANSWER, {
        kind: ExperienceKind.Answer,
        blocks: answerBlocks(["answer.kpi"]),
      }),
    ).toEqual([{ path: "1", code: "unknown_block", block: "answer.alert" }]);
  });

  it("narrows to an allow-list, and fails closed on an unknown allowed key", () => {
    expect([...answerBlocks(["answer.table", "answer.kpi"]).keys()]).toEqual([
      "answer.kpi",
      "answer.table",
    ]);
    expect(() => answerBlocks(["answer.mcp_app"])).toThrow(RangeError);
  });

  it("keeps the wire's AnswerNode assignable to the L2 DocumentNode", () => {
    expectTypeOf<AnswerNode>().toExtend<DocumentNode>();
  });
});
