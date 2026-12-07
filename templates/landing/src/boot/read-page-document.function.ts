/**
 * Stackra file contract:
 * Purpose: `readPageDocument(page)`, the published experience document of the requested page, which an edge writes
 *          into the HTML as `<script type="application/json" id="stackra-document">` beside the startup record (the
 *          dev server writes the seed document the same way); `null` when there is none (a static site, or a host
 *          without an experience service, where the bundles' seed pages are drawn instead).
 * Boundary: reads the DOM only; the shell never asks an API for the document.
 * Runtime: browser
 * Governing contract: ADR 0440 (decisions 3 and 5); ADR 0437 (decision 2.6).
 */
import { PAGE_DOCUMENT_ID } from "#src/constants/page-document-id.constant";

/**
 * The page's published document, or `null`.
 *
 * @throws Error when the element holds text that is not JSON.
 * @example
 * const edge = readPageDocument(document);
 */
export function readPageDocument(page: Document): unknown {
  const element = page.getElementById(PAGE_DOCUMENT_ID);
  if (element === null) return null;
  try {
    return JSON.parse(element.textContent ?? "") as unknown;
  } catch {
    throw new Error(`The #${PAGE_DOCUMENT_ID} element does not hold JSON`);
  }
}
