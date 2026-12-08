/**
 * Stackra file contract:
 * Purpose: `DevToolWebhook`, one raw inbound webhook call as a dev-tool Connection receives it: the headers and the body
 *          bytes as text, exactly as sent.
 * Boundary: a type only. The body is the raw text, because a signature (GitHub's `X-Hub-Signature-256`, Linear's
 *           `Linear-Signature`, GitLab's token) is computed over the exact bytes; a parsed and re-serialised body would
 *           fail it. Header names are lower-case.
 * Runtime: isomorphic
 * Governing contract: STA-3551; ADR 0355 (decisions 1 and 6); ADR 0447 (connectors by capability).
 */

/** A raw webhook call. */
export interface DevToolWebhook {
  /** The request headers, names in lower case. */
  readonly headers: Readonly<Record<string, string>>;

  /** The raw request body. */
  readonly body: string;
}
