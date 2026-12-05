/**
 * Stackra file contract:
 * Purpose: `AnswerDocument`, the inside of `AnswerBlocks`' boundary: it registers catalogue v1 on the web, then draws
 *          the answer document through `DocumentRenderer`.
 * Boundary: internal to `AnswerBlocks`. Registering here, under the boundary, means a registration that throws (an
 *           `answer.*` key already another class's, from a second copy of the package) shows "part not shown" for this
 *           answer instead of taking the widget down.
 * Runtime: browser
 * Governing contract: ADR 0538 (decision 22, amendment of 2026-12-05).
 */
import { DocumentRenderer } from "@stackra/experience/react";
import type { ReactElement } from "react";

import type { AnswerDocumentProps } from "#react/answer-blocks/answer-document.props";
import { registerAnswerBlocks } from "#react/answer-blocks/register-answer-blocks.function";

/** Registers the catalogue and draws one answer document. */
export function AnswerDocument({ blocks }: AnswerDocumentProps): ReactElement {
  registerAnswerBlocks();
  return <DocumentRenderer document={blocks} />;
}
