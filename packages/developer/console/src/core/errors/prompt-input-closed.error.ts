/**
 * Stackra file contract:
 * Purpose: `PromptInputClosedError`, a prompt whose input ended before it was answered: a terminal that went away, or
 *          a script that fed the run fewer answers than it asks for (`script -q /dev/null stackra create` with an
 *          empty stdin). The run exits 2 with a clear line, never with Node's "unsettled top-level await" and exit 13
 *          (STA-3462, R13).
 * Boundary: a `UsageError`, so the kernel treats it as one: the person changes the invocation (passes the answer as
 *           an option, or runs it in a terminal).
 * Runtime: isomorphic
 * Governing contract: STA-1730 spec FR-023 (a prompt that cannot be answered names the way to answer it); STA-3462.
 */
import { UsageError } from "#core/errors/usage.error";

/** A prompt left unanswered because its input closed. */
export class PromptInputClosedError extends UsageError {
  /**
   * @param message - the prompt's question.
   */
  constructor(message: string) {
    super(
      `No answer to "${message}": the input closed`,
      "Pass the answer as an option, or run it in a terminal",
    );
    this.name = "PromptInputClosedError";
  }
}
