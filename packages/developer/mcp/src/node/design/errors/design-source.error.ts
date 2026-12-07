/**
 * Stackra file contract:
 * Purpose: `DesignSourceError`, a design source that is missing (`source-unavailable`: no installed `@stackra/ui` or
 *          `@stackra/tokens`, no `stackra-ui` skill) or unreadable (`source-invalid`). The server answers the tool
 *          call with a failed document carrying the code and message, never a protocol error, so the agent reads why.
 * Boundary: a plain `Error` with a kebab-case code; the message names the path and the variable that overrides it.
 * Runtime: node
 * Governing contract: STA-3660.
 */

/**
 * A missing or unreadable design source.
 *
 * @example
 * throw new DesignSourceError("source-unavailable", "@stackra/ui is not installed above /app.");
 */
export class DesignSourceError extends Error {
  /** `source-unavailable` or `source-invalid`. */
  readonly code: string;

  /**
   * @param code - the failure code the tool result carries.
   * @param message - what is missing and how to point the server at it.
   */
  constructor(code: string, message: string) {
    super(message);
    this.name = "DesignSourceError";
    this.code = code;
  }
}
