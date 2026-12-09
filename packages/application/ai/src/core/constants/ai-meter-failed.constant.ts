/**
 * Stackra file contract:
 * Purpose: `AI_METER_FAILED`, the log event `AgentRuntime` writes when metering a loop's spent tokens failed.
 * Boundary: a log event code with the run id, the model and the token counts, and the cause; never the prompt or the
 *           answer. It never changes the run's answer or hides the run's own error: the run already settled or failed.
 * Runtime: isomorphic
 * Governing contract: ADR 0216 (decision 2: the runtime meters every loop); ADR 0147 (structured log events); STA-3962.
 */

/** The log event of a token meter write that failed. */
export const AI_METER_FAILED = "ai.meter_failed";
