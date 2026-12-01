/**
 * Stackra file contract:
 * Purpose: `AgentsConfigError`, raised when `.agents/agents.yaml` or `.agents/quality-words.yaml` is not valid YAML or
 *          breaks its shape; the message names the file and every problem.
 * Boundary: an error class only.
 * Runtime: node
 * Governing contract: ADR 0502; STA-2941.
 */

/** An invalid agent configuration. */
export class AgentsConfigError extends Error {
  /**
   * @param message - the file and its problems.
   * @example
   * throw new AgentsConfigError(".agents/agents.yaml: specs.rules: expected stackra or neutral");
   */
  constructor(message: string) {
    super(message);
    this.name = "AgentsConfigError";
  }
}
