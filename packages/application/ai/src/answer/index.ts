/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./answer` entry of @stackra/ai, catalogue v1 as `Block` classes of kind `answer`
 *          (`AnswerKpiBlock` to `AnswerNoSourceBlock`), each joined to its props schema from `./contracts`, and
 *          `answerBlocks()`, the allow-list map the server hands to `validateDocument`, until `stackra gen` writes the
 *          entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. Depends on `@stackra/experience` (the `Block` kind) and this
 *           package's `./contracts`; no React, no DOM, no other entry (ADR 0538 decision 33: no cycle).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision; ADR 0538 (decisions 14, 21, 33).
 */
export { AnswerActionsBlock } from "#answer/blocks/answer-actions.block";
export { AnswerAlertBlock } from "#answer/blocks/answer-alert.block";
export { AnswerArtifactBlock } from "#answer/blocks/answer-artifact.block";
export { AnswerChartBlock } from "#answer/blocks/answer-chart.block";
export { AnswerCodeBlock } from "#answer/blocks/answer-code.block";
export { AnswerDiffBlock } from "#answer/blocks/answer-diff.block";
export { AnswerDraftBlock } from "#answer/blocks/answer-draft.block";
export { AnswerFormBlock } from "#answer/blocks/answer-form.block";
export { AnswerGuideBlock } from "#answer/blocks/answer-guide.block";
export { AnswerKpiBlock } from "#answer/blocks/answer-kpi.block";
export { AnswerKpiGroupBlock } from "#answer/blocks/answer-kpi-group.block";
export { AnswerNoSourceBlock } from "#answer/blocks/answer-no-source.block";
export { AnswerPropertiesBlock } from "#answer/blocks/answer-properties.block";
export { AnswerRecordListBlock } from "#answer/blocks/answer-record-list.block";
export { AnswerStepsBlock } from "#answer/blocks/answer-steps.block";
export { AnswerSuggestionsBlock } from "#answer/blocks/answer-suggestions.block";
export { AnswerTableBlock } from "#answer/blocks/answer-table.block";
export { AnswerTimelineBlock } from "#answer/blocks/answer-timeline.block";
export { AnswerWidgetRefBlock } from "#answer/blocks/answer-widget-ref.block";
export { answerBlocks } from "#answer/functions/answer-blocks.function";
