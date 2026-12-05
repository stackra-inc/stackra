/**
 * Stackra file contract:
 * Purpose: `DecisionPreview`, what a decision card shows before the press: `title`, `lines`, an optional `amount` and
 *          an optional `diff`.
 * Boundary: a type only, inferred from `DECISION_PREVIEW_SCHEMA`.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 23 and 24).
 */
import type { z } from "zod";

import type { DECISION_PREVIEW_SCHEMA } from "#contracts/wire/decision-preview-schema.constant";

/** A decision's preview. */
export type DecisionPreview = z.infer<typeof DECISION_PREVIEW_SCHEMA>;
