/**
 * Stackra file contract:
 * Purpose: `AnswerAlertBlock`, the catalogue v1 block `answer.alert`: a notice with its tone, placed only in an answer document.
 * Boundary: a block declaration only, with no fields: its props are the hand-written zod constant `ANSWER_ALERT_SCHEMA` of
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
import { ANSWER_ALERT_SCHEMA } from "#contracts/answer/answer-alert-schema.constant";

/** The `answer.alert` block. */
export class AnswerAlertBlock extends Block({
  category: BlockCategory.Assistant,
  icon: ANSWER_BLOCK_ICONS.alert,
  kinds: [ExperienceKind.Answer],
}) {}

registerSchemas([[AnswerAlertBlock, ANSWER_ALERT_SCHEMA]]);
