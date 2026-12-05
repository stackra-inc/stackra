/**
 * Stackra file contract:
 * Purpose: `AnswerArtifactBlock`, the catalogue v1 block `answer.artifact`: a saved file, never a link, placed only in an answer document.
 * Boundary: a block declaration only, with no fields: its props are the hand-written zod constant `ANSWER_ARTIFACT_SCHEMA` of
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
import { ANSWER_ARTIFACT_SCHEMA } from "#contracts/answer/answer-artifact-schema.constant";

/** The `answer.artifact` block. */
export class AnswerArtifactBlock extends Block({
  category: BlockCategory.Assistant,
  icon: ANSWER_BLOCK_ICONS.artifact,
  kinds: [ExperienceKind.Answer],
}) {}

registerSchemas([[AnswerArtifactBlock, ANSWER_ARTIFACT_SCHEMA]]);
