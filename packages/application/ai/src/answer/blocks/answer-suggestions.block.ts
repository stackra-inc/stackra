/**
 * Stackra file contract:
 * Purpose: `AnswerSuggestionsBlock`, the catalogue v1 block `answer.suggestions`: follow-up prompts, placed only in an answer document.
 * Boundary: a block declaration only, with no fields: its props are the hand-written zod constant `ANSWER_SUGGESTIONS_SCHEMA` of
 *           `@stackra/ai/contracts`, joined to the class by `registerSchemas` when the module loads (as `PageContext`
 *           is), so a host without gen still validates it. Category `assistant` keeps it out of page builders'
 *           palettes; kind `answer` keeps it out of every other document. Its renderers live in `@stackra/blocks`.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 19, 20, 21 and 22); ADR 0294 (decision 16).
 */
import { Block, BlockCategory } from "@stackra/experience";
import { ExperienceKind } from "@stackra/experience/contracts";
import { registerSchemas } from "@stackra/validation";

import { ANSWER_BLOCK_ICONS } from "#answer/constants/answer-block-icons.constant";
import { ANSWER_SUGGESTIONS_SCHEMA } from "#contracts/answer/answer-suggestions-schema.constant";

/** The `answer.suggestions` block. */
export class AnswerSuggestionsBlock extends Block({
  category: BlockCategory.Assistant,
  icon: ANSWER_BLOCK_ICONS.suggestions,
  kinds: [ExperienceKind.Answer],
}) {}

registerSchemas([[AnswerSuggestionsBlock, ANSWER_SUGGESTIONS_SCHEMA]]);
