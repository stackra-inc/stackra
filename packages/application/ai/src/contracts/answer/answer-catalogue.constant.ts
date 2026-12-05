/**
 * Stackra file contract:
 * Purpose: `ANSWER_CATALOGUE`, catalogue v1 as data: each of the nineteen core answer block keys (`answer.kpi` to
 *          `answer.no_source`) to the zod schema of its props.
 * Boundary: data only, frozen. The one list a host without gen reads to validate an answer document's props, and the
 *           list a host's `Block` classes of kind `answer` are joined to (`registerSchemas`). The catalogue's version travels in each
 *           `data-blocks` part (`catalogue: "1.0"`), never in a key (ADR 0538 decision 22). Plan section 8.2 lists
 *           twenty rows; `answer.mcp_app` is left for later, so v1 holds nineteen.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 22); the approved kit plan, section 8.2.
 */
import type { z } from "zod";

import { ANSWER_KPI_SCHEMA } from "#contracts/answer/answer-kpi-schema.constant";
import { ANSWER_KPI_GROUP_SCHEMA } from "#contracts/answer/answer-kpi-group-schema.constant";
import { ANSWER_CHART_SCHEMA } from "#contracts/answer/answer-chart-schema.constant";
import { ANSWER_TABLE_SCHEMA } from "#contracts/answer/answer-table-schema.constant";
import { ANSWER_RECORD_LIST_SCHEMA } from "#contracts/answer/answer-record-list-schema.constant";
import { ANSWER_PROPERTIES_SCHEMA } from "#contracts/answer/answer-properties-schema.constant";
import { ANSWER_TIMELINE_SCHEMA } from "#contracts/answer/answer-timeline-schema.constant";
import { ANSWER_STEPS_SCHEMA } from "#contracts/answer/answer-steps-schema.constant";
import { ANSWER_ALERT_SCHEMA } from "#contracts/answer/answer-alert-schema.constant";
import { ANSWER_FORM_SCHEMA } from "#contracts/answer/answer-form-schema.constant";
import { ANSWER_ACTIONS_SCHEMA } from "#contracts/answer/answer-actions-schema.constant";
import { ANSWER_SUGGESTIONS_SCHEMA } from "#contracts/answer/answer-suggestions-schema.constant";
import { ANSWER_DRAFT_SCHEMA } from "#contracts/answer/answer-draft-schema.constant";
import { ANSWER_CODE_SCHEMA } from "#contracts/answer/answer-code-schema.constant";
import { ANSWER_DIFF_SCHEMA } from "#contracts/answer/answer-diff-schema.constant";
import { ANSWER_ARTIFACT_SCHEMA } from "#contracts/answer/answer-artifact-schema.constant";
import { ANSWER_WIDGET_REF_SCHEMA } from "#contracts/answer/answer-widget-ref-schema.constant";
import { ANSWER_GUIDE_SCHEMA } from "#contracts/answer/answer-guide-schema.constant";
import { ANSWER_NO_SOURCE_SCHEMA } from "#contracts/answer/answer-no-source-schema.constant";

/** Catalogue v1: block key to props schema. */
export const ANSWER_CATALOGUE = Object.freeze({
  "answer.kpi": ANSWER_KPI_SCHEMA,
  "answer.kpi_group": ANSWER_KPI_GROUP_SCHEMA,
  "answer.chart": ANSWER_CHART_SCHEMA,
  "answer.table": ANSWER_TABLE_SCHEMA,
  "answer.record_list": ANSWER_RECORD_LIST_SCHEMA,
  "answer.properties": ANSWER_PROPERTIES_SCHEMA,
  "answer.timeline": ANSWER_TIMELINE_SCHEMA,
  "answer.steps": ANSWER_STEPS_SCHEMA,
  "answer.alert": ANSWER_ALERT_SCHEMA,
  "answer.form": ANSWER_FORM_SCHEMA,
  "answer.actions": ANSWER_ACTIONS_SCHEMA,
  "answer.suggestions": ANSWER_SUGGESTIONS_SCHEMA,
  "answer.draft": ANSWER_DRAFT_SCHEMA,
  "answer.code": ANSWER_CODE_SCHEMA,
  "answer.diff": ANSWER_DIFF_SCHEMA,
  "answer.artifact": ANSWER_ARTIFACT_SCHEMA,
  "answer.widget_ref": ANSWER_WIDGET_REF_SCHEMA,
  "answer.guide": ANSWER_GUIDE_SCHEMA,
  "answer.no_source": ANSWER_NO_SOURCE_SCHEMA,
} as const satisfies Readonly<Record<string, z.ZodType>>);
