/**
 * Stackra file contract:
 * Purpose: `PressSource`, where a decision press came from: the app's own card (`in_app`), an MCP elicitation, a
 *          channel button or a push action. The effective configuration lists the accepted ones
 *          (`tools.approvals.pressSources`).
 * Boundary: a type only, derived from the configuration schema, so the two never drift.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 23 and 24); the approved kit plan (accepted press sources).
 */
import type { AssistantServerConfig } from "#contracts/config/assistant-server-config.type";

/** One press source. */
export type PressSource = AssistantServerConfig["tools"]["approvals"]["pressSources"][number];
