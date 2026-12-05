/**
 * Stackra file contract:
 * Purpose: `AssistantMode`, how the person wants a turn handled: `ask` (answer and propose, no writes), `act` (writes
 *          through decisions), `plan` (a plan to approve first) or `build` (a sandbox run, Agentic).
 * Boundary: an enum (`Enum.of`), snake_case codes (ADR 0231). The `send` client message carries one; the server runs
 *           a mode only when the effective configuration offers it (`tools.modes`) and refuses the rest. A mode never
 *           widens what the person may do: every write is still a decision.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11 and 23); the approved kit plan, section 5 (`ToolsConfig.modes`).
 */
import { Enum } from "@stackra/contracts";

/**
 * A turn's mode.
 *
 * @example
 * client.send({ text: "What did we sell today?", mode: AssistantMode.Ask });
 */
export const AssistantMode = Enum.of({
  /** Answer and propose; no write runs. */
  Ask: "ask",
  /** Act for the person; each write waits for a decision. */
  Act: "act",
  /** Write a plan the person approves before anything runs. */
  Plan: "plan",
  /** Run a build in a sandbox (Agentic Studio). */
  Build: "build",
});

/** One of the codes above. */
export type AssistantMode = Enum.Value<typeof AssistantMode>;
