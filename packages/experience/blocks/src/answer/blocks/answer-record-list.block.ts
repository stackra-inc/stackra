/**
 * Stackra file contract:
 * Purpose: `AnswerRecordListBlock`, the catalogue v1 block `answer.record_list`: a list of records by handle, placed
 *          only in an answer document.
 * Boundary: a block declaration only, with no fields: its props are the hand-written zod constant
 *           `ANSWER_RECORD_LIST_SCHEMA` of `@stackra/ai/contracts` (read through `ANSWER_CATALOGUE`), joined to the
 *           class by `registerSchemas` when the module loads, so a host without gen still validates it. Category
 *           `assistant` keeps it out of page builders' palettes; kind `answer` keeps it out of every other document.
 *           Its web renderer is in this package's `./assistant` entry.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 19 to 22, amendment of 2026-12-05); ADR 0294 (decision 16).
 */
import { ANSWER_CATALOGUE } from "@stackra/ai/contracts";
import { Block, BlockCategory } from "@stackra/experience";
import { ExperienceKind } from "@stackra/experience/contracts";
import { registerSchemas } from "@stackra/validation";

import { ANSWER_BLOCK_ICONS } from "#answer/constants/answer-block-icons.constant";

/** The `answer.record_list` block. */
export class AnswerRecordListBlock extends Block({
  category: BlockCategory.Assistant,
  icon: ANSWER_BLOCK_ICONS.recordList,
  kinds: [ExperienceKind.Answer],
}) {}

registerSchemas([[AnswerRecordListBlock, ANSWER_CATALOGUE["answer.record_list"]]]);
