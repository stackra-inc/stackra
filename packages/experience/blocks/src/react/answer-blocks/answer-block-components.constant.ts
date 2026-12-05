/**
 * Stackra file contract:
 * Purpose: `ANSWER_BLOCK_COMPONENTS`, the web component of each catalogue v1 key (`answer.kpi` to `answer.no_source`),
 *          which `registerAnswerBlocks` hands to `registerBlocks` with the block classes of `./answer`.
 * Boundary: data only; typed by the catalogue's keys, so a key without a web renderer is a type error.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 21, 22 and 32); ADR 0112 (X9: a component per target).
 */
import type { ANSWER_CATALOGUE } from "@stackra/ai/contracts";
import type { ComponentType } from "react";

import { AnswerActions } from "#react/answer-blocks/answer-actions";
import { AnswerAlert } from "#react/answer-blocks/answer-alert";
import { AnswerArtifact } from "#react/answer-blocks/answer-artifact";
import { AnswerChart } from "#react/answer-blocks/answer-chart";
import { AnswerCode } from "#react/answer-blocks/answer-code";
import { AnswerDiff } from "#react/answer-blocks/answer-diff";
import { AnswerDraft } from "#react/answer-blocks/answer-draft";
import { AnswerForm } from "#react/answer-blocks/answer-form";
import { AnswerGuide } from "#react/answer-blocks/answer-guide";
import { AnswerKpi } from "#react/answer-blocks/answer-kpi";
import { AnswerKpiGroup } from "#react/answer-blocks/answer-kpi-group";
import { AnswerNoSource } from "#react/answer-blocks/answer-no-source";
import { AnswerProperties } from "#react/answer-blocks/answer-properties";
import { AnswerRecordList } from "#react/answer-blocks/answer-record-list";
import { AnswerSteps } from "#react/answer-blocks/answer-steps";
import { AnswerSuggestions } from "#react/answer-blocks/answer-suggestions";
import { AnswerTable } from "#react/answer-blocks/answer-table";
import { AnswerTimeline } from "#react/answer-blocks/answer-timeline";
import { AnswerWidgetRef } from "#react/answer-blocks/answer-widget-ref";

/** Each catalogue key's web component. */
export const ANSWER_BLOCK_COMPONENTS: Readonly<
  Record<keyof typeof ANSWER_CATALOGUE, ComponentType<never>>
> = Object.freeze({
  "answer.kpi": AnswerKpi,
  "answer.kpi_group": AnswerKpiGroup,
  "answer.chart": AnswerChart,
  "answer.table": AnswerTable,
  "answer.record_list": AnswerRecordList,
  "answer.properties": AnswerProperties,
  "answer.timeline": AnswerTimeline,
  "answer.steps": AnswerSteps,
  "answer.alert": AnswerAlert,
  "answer.form": AnswerForm,
  "answer.actions": AnswerActions,
  "answer.suggestions": AnswerSuggestions,
  "answer.draft": AnswerDraft,
  "answer.code": AnswerCode,
  "answer.diff": AnswerDiff,
  "answer.artifact": AnswerArtifact,
  "answer.widget_ref": AnswerWidgetRef,
  "answer.guide": AnswerGuide,
  "answer.no_source": AnswerNoSource,
});
