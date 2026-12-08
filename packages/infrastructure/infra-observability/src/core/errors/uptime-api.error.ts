/**
 * Stackra file contract:
 * Purpose: `UptimeApiError`, thrown when the Better Stack Uptime API refuses a call of the API fallback
 *          (`applyUptimeMonitors`, `listUptimeMonitors`): the method, the path and the HTTP status, and the body's
 *          first error text when it has one, so the operator sees what the API said (a bad token is a 401).
 * Boundary: a plain `Error`. Never carries the token: the message is built from the request's method and path and
 *           the response only.
 * Runtime: isomorphic
 * Governing contract: ADR 0185 (decision 1); STA-3706.
 */

/**
 * A refused Better Stack Uptime API call.
 *
 * @example
 * try {
 *   await applyUptimeMonitors({ token, specs });
 * } catch (error) {
 *   if (error instanceof UptimeApiError && error.status === 401) console.error("the token was refused");
 * }
 */
export class UptimeApiError extends Error {
  /** The HTTP status the API answered with. */
  readonly status: number;

  /**
   * @param method - the request's method, `POST`.
   * @param path - the request's path, `/api/v2/monitors`.
   * @param status - the HTTP status.
   * @param detail - the response's error text, or an empty string.
   */
  constructor(method: string, path: string, status: number, detail: string) {
    super(
      `Better Stack refused ${method} ${path} with HTTP ${status}${detail === "" ? "" : `: ${detail}`}`,
    );
    this.name = "UptimeApiError";
    this.status = status;
  }
}
