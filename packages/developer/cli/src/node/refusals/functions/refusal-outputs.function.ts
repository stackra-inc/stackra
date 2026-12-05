/**
 * Stackra file contract:
 * Purpose: `refusalOutputs()`, the exact text of each generated refusal-catalogue file, by repository-relative path:
 *          the published JSON (`refusalDocument()` in oxfmt's shape through gen's `formatJson`, one trailing
 *          newline) and the docs page (`renderRefusalsPage`). `stackra refusals` writes these and the drift check compares against them, so the
 *          two can never disagree about what "current" means.
 * Boundary: pure: builds text from `@stackra/gen`'s catalogue; reads and writes nothing. An installed CLI reads gen's
 *           built `dist`, so after editing the catalogue rebuild gen before `stackra refusals` (the gen and CLI tests
 *           read the source and catch a stale file either way).
 * Runtime: node
 * Governing contract: ADR 0294 (decision 22); STA-3294 question 8 (the published refusal catalogue).
 */
import { formatJson, refusalDocument, renderRefusalsPage } from "@stackra/gen";

import { REFUSAL_OUTPUTS } from "#node/refusals/constants/refusal-outputs.constant";

/**
 * The generated refusal-catalogue files.
 *
 * @returns each file's repository-relative path and its full text.
 * @example
 * refusalOutputs().map((file) => file.path);
 * // ["packages/developer/gen/refusals.json", "apps/docs/src/docs/build/refusals.mdx"]
 */
export function refusalOutputs(): { readonly path: string; readonly text: string }[] {
  const document = refusalDocument();
  return [
    { path: REFUSAL_OUTPUTS.json, text: formatJson(document) },
    { path: REFUSAL_OUTPUTS.page, text: renderRefusalsPage(document) },
  ];
}
