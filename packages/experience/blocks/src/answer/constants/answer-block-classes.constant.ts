/**
 * Stackra file contract:
 * Purpose: `ANSWER_BLOCK_CLASSES`, catalogue v1's `Block` classes by key (`answer.kpi` to `answer.no_source`), in the
 *          order of `ANSWER_CATALOGUE`.
 * Boundary: data only: a frozen list of `[key, class]` pairs. Importing it loads every block class, which joins each
 *           to its props schema (`registerSchemas`). `answerBlocks()` builds the allow-list map from it.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 22).
 */
import type { BlockClass } from "@stackra/experience";

import { AnswerKpiBlock } from "#answer/blocks/answer-kpi.block";
import { AnswerKpiGroupBlock } from "#answer/blocks/answer-kpi-group.block";
import { AnswerChartBlock } from "#answer/blocks/answer-chart.block";
import { AnswerTableBlock } from "#answer/blocks/answer-table.block";
import { AnswerRecordListBlock } from "#answer/blocks/answer-record-list.block";
import { AnswerPropertiesBlock } from "#answer/blocks/answer-properties.block";
import { AnswerTimelineBlock } from "#answer/blocks/answer-timeline.block";
import { AnswerStepsBlock } from "#answer/blocks/answer-steps.block";
import { AnswerAlertBlock } from "#answer/blocks/answer-alert.block";
import { AnswerFormBlock } from "#answer/blocks/answer-form.block";
import { AnswerActionsBlock } from "#answer/blocks/answer-actions.block";
import { AnswerSuggestionsBlock } from "#answer/blocks/answer-suggestions.block";
import { AnswerDraftBlock } from "#answer/blocks/answer-draft.block";
import { AnswerCodeBlock } from "#answer/blocks/answer-code.block";
import { AnswerDiffBlock } from "#answer/blocks/answer-diff.block";
import { AnswerArtifactBlock } from "#answer/blocks/answer-artifact.block";
import { AnswerWidgetRefBlock } from "#answer/blocks/answer-widget-ref.block";
import { AnswerGuideBlock } from "#answer/blocks/answer-guide.block";
import { AnswerNoSourceBlock } from "#answer/blocks/answer-no-source.block";

/** Catalogue v1's block classes, by key. */
export const ANSWER_BLOCK_CLASSES: readonly (readonly [string, BlockClass])[] = Object.freeze([
  ["answer.kpi", AnswerKpiBlock],
  ["answer.kpi_group", AnswerKpiGroupBlock],
  ["answer.chart", AnswerChartBlock],
  ["answer.table", AnswerTableBlock],
  ["answer.record_list", AnswerRecordListBlock],
  ["answer.properties", AnswerPropertiesBlock],
  ["answer.timeline", AnswerTimelineBlock],
  ["answer.steps", AnswerStepsBlock],
  ["answer.alert", AnswerAlertBlock],
  ["answer.form", AnswerFormBlock],
  ["answer.actions", AnswerActionsBlock],
  ["answer.suggestions", AnswerSuggestionsBlock],
  ["answer.draft", AnswerDraftBlock],
  ["answer.code", AnswerCodeBlock],
  ["answer.diff", AnswerDiffBlock],
  ["answer.artifact", AnswerArtifactBlock],
  ["answer.widget_ref", AnswerWidgetRefBlock],
  ["answer.guide", AnswerGuideBlock],
  ["answer.no_source", AnswerNoSourceBlock],
]);
