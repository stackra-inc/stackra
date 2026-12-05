/**
 * Stackra file contract:
 * Purpose: tests of the product answer block registry and the validator's wire limits: a registered product block
 *          passes the validator and may be allowed by name; an unregistered one stays `unknown_block` and an allow-list
 *          naming it stays `allow_list_invalid`; the registry refuses a bad key, a catalogue key, a taken key and a
 *          class that is not a block of kind `answer`; and the validator refuses a part nine deep (`too_deep`) or with
 *          33 top-level blocks (`too_many_blocks`), the wire's limits.
 * Boundary: unit tier; runs the real `validateDocument` and block classes, no model, no container.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 21, 22 and 28, amendment of 2026-12-05).
 */
import type { AnswerNode, BlocksPart } from "@stackra/ai/contracts";
import { Block, BlockCategory } from "@stackra/experience";
import { ExperienceKind } from "@stackra/experience/contracts";
import { describe, expect, it } from "@stackra/testing";
import { registerSchemas } from "@stackra/validation";
import { z } from "zod";

import { ExperienceAnswerValidatorDriver } from "#answer/drivers/experience-answer-validator.driver";
import { answerBlocks } from "#answer/functions/answer-blocks.function";
import { registerAnswerProductBlocks } from "#answer/functions/register-answer-product-blocks.function";

/** A product's own answer block. */
class InvoiceAnswerBlock extends Block({
  category: BlockCategory.Assistant,
  icon: "receipt",
  kinds: [ExperienceKind.Answer],
}) {}
registerSchemas([[InvoiceAnswerBlock, z.strictObject({ number: z.string() })]]);

/** A page block, which an answer must never take. */
class BannerBlock extends Block({
  category: BlockCategory.Marketing,
  icon: "image",
}) {}
registerSchemas([[BannerBlock, z.strictObject({})]]);

/** A part with the given nodes. */
const part = (blocks: readonly AnswerNode[]): BlocksPart => ({
  v: 1,
  catalogue: "1.0",
  blocks: [...blocks],
});

/** A node nested `depth` deep. */
const nested = (depth: number): AnswerNode =>
  depth <= 1
    ? { block: "answer.alert", props: { tone: "info", title: "x" } }
    : { block: "answer.alert", props: { tone: "info", title: "x" }, children: [nested(depth - 1)] };

describe("product answer blocks", () => {
  const validator = new ExperienceAnswerValidatorDriver();
  const invoice = part([{ block: "answer.invoice", props: { number: "INV-7" } }]);

  it("keeps an unregistered product block out", () => {
    expect(validator.validate(invoice)).toEqual([
      { path: "0", code: "unknown_block", block: "answer.invoice" },
    ]);
    expect(validator.validate(invoice, ["answer.invoice"])).toEqual([
      { path: "", code: "allow_list_invalid" },
    ]);
  });

  it("lets a registered product block pass, and be allowed by name", () => {
    registerAnswerProductBlocks([["answer.invoice", InvoiceAnswerBlock]]);
    expect(validator.validate(invoice)).toEqual([]);
    expect(validator.validate(invoice, ["answer.invoice", "answer.kpi"])).toEqual([]);
    expect([...answerBlocks(["answer.invoice"]).keys()]).toEqual(["answer.invoice"]);
  });

  it("refuses a bad key, a catalogue key, a taken key and a page block", () => {
    expect(() => registerAnswerProductBlocks([["web.invoice", InvoiceAnswerBlock]])).toThrow(
      RangeError,
    );
    expect(() => registerAnswerProductBlocks([["answer.kpi", InvoiceAnswerBlock]])).toThrow(
      RangeError,
    );
    expect(() => registerAnswerProductBlocks([["answer.invoice", BannerBlock]])).toThrow(
      RangeError,
    );
    expect(() => registerAnswerProductBlocks([["answer.banner", BannerBlock]])).toThrow(TypeError);
  });
});

describe("the validator's wire limits", () => {
  const validator = new ExperienceAnswerValidatorDriver();

  it("takes a part eight deep and refuses one nine deep", () => {
    expect(validator.validate(part([nested(8)]))).toEqual([]);
    expect(validator.validate(part([nested(9)])).map((problem) => problem.code)).toContain(
      "too_deep",
    );
  });

  it("takes 32 top-level blocks and refuses 33", () => {
    const kpi: AnswerNode = { block: "answer.kpi", props: { label: "x", value: 1 } };
    expect(validator.validate(part(Array.from({ length: 32 }, () => kpi)))).toEqual([]);
    expect(validator.validate(part(Array.from({ length: 33 }, () => kpi)))).toEqual([
      { path: "", code: "too_many_blocks" },
    ]);
  });
});
