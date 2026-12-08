/**
 * Stackra file contract:
 * Purpose: `ProdFault`, one fault the production watch saw on a live page (STA-3695): its rule (`kind`), the page path,
 *          the detail the rule recorded and, once the run attaches them, the spec and the project (locale, device,
 *          colour scheme) it happened in. `faultSignature` turns it into the key that makes one fault one issue.
 * Boundary: type only; pure data, written to the JSONL findings file and to the tracker.
 * Runtime: node
 * Governing contract: ADR 0182 (the e2e tier); ADR 0184 (observability); STA-3695.
 */

/** One fault on a live page. */
export type ProdFault = {
  /**
   * The rule that fired: an uncaught page error, a first-party console error, a first-party 4xx or 5xx response, a
   * broken image, horizontal overflow, or an empty heading.
   */
  readonly kind: "pageerror" | "console" | "response" | "image" | "overflow" | "empty-heading";
  /** The path of the page the fault was seen on, without its query (`/en/pricing`). */
  readonly path: string;
  /** What the rule saw: the error message, the console text, `<status> <method> <url>`, the image URL, the width. */
  readonly detail: string;
  /** The spec (test title path) it happened in, once known. */
  readonly spec?: string;
  /** The Playwright project it happened in (`ar-phone-dark`), once known. */
  readonly project?: string;
};
