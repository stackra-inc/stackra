/**
 * Stackra file contract:
 * Purpose: `ANSWER_BLOCK_COMPONENTS`, the native component of each catalogue v1 answer block, by its key
 *          (`answer.kpi` → `NativeAnswerKpi`): the phone's half of the web map with the same name.
 * Boundary: a constant; `registerAnswerBlocks` (native) joins each to its `Block` class from `@stackra/blocks/answer`.
 *           The record's type makes a missing catalogue key a compile error, so the phone never lags the catalogue.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 21 and 32, amendment of 2026-12-05); ADR 0302 (decision 3: one API on web
 *                     and native); STA-3327.
 */
import type { ANSWER_CATALOGUE } from "@stackra/ai/contracts";
import type { ComponentType } from "react";

import { NativeAnswerActions } from "#native/answer-blocks/native-answer-actions";
import { NativeAnswerAlert } from "#native/answer-blocks/native-answer-alert";
import { NativeAnswerArtifact } from "#native/answer-blocks/native-answer-artifact";
import { NativeAnswerChart } from "#native/answer-blocks/native-answer-chart";
import { NativeAnswerCode } from "#native/answer-blocks/native-answer-code";
import { NativeAnswerDiff } from "#native/answer-blocks/native-answer-diff";
import { NativeAnswerDraft } from "#native/answer-blocks/native-answer-draft";
import { NativeAnswerForm } from "#native/answer-blocks/native-answer-form";
import { NativeAnswerGuide } from "#native/answer-blocks/native-answer-guide";
import { NativeAnswerKpi } from "#native/answer-blocks/native-answer-kpi";
import { NativeAnswerKpiGroup } from "#native/answer-blocks/native-answer-kpi-group";
import { NativeAnswerNoSource } from "#native/answer-blocks/native-answer-no-source";
import { NativeAnswerProperties } from "#native/answer-blocks/native-answer-properties";
import { NativeAnswerRecordList } from "#native/answer-blocks/native-answer-record-list";
import { NativeAnswerSteps } from "#native/answer-blocks/native-answer-steps";
import { NativeAnswerSuggestions } from "#native/answer-blocks/native-answer-suggestions";
import { NativeAnswerTable } from "#native/answer-blocks/native-answer-table";
import { NativeAnswerTimeline } from "#native/answer-blocks/native-answer-timeline";
import { NativeAnswerWidgetRef } from "#native/answer-blocks/native-answer-widget-ref";

/** The native component of each answer block. */
export const ANSWER_BLOCK_COMPONENTS: Readonly<
  Record<keyof typeof ANSWER_CATALOGUE, ComponentType<never>>
> = Object.freeze({
  "answer.kpi": NativeAnswerKpi,
  "answer.kpi_group": NativeAnswerKpiGroup,
  "answer.chart": NativeAnswerChart,
  "answer.table": NativeAnswerTable,
  "answer.record_list": NativeAnswerRecordList,
  "answer.properties": NativeAnswerProperties,
  "answer.timeline": NativeAnswerTimeline,
  "answer.steps": NativeAnswerSteps,
  "answer.alert": NativeAnswerAlert,
  "answer.form": NativeAnswerForm,
  "answer.actions": NativeAnswerActions,
  "answer.suggestions": NativeAnswerSuggestions,
  "answer.draft": NativeAnswerDraft,
  "answer.code": NativeAnswerCode,
  "answer.diff": NativeAnswerDiff,
  "answer.artifact": NativeAnswerArtifact,
  "answer.widget_ref": NativeAnswerWidgetRef,
  "answer.guide": NativeAnswerGuide,
  "answer.no_source": NativeAnswerNoSource,
});
