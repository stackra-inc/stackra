/**
 * Stackra file contract:
 * Purpose: `EgressAuditEntry`, the one access-log entry the egress gateway writes for each request, allowed or denied:
 *          who (tenant, task, sandbox, actor and the human it acts for), where (host, method, path without the query),
 *          the outcome (the decision, the reason for a denial, the status) and its size and duration.
 * Boundary: a type only, plain data. Never a body, a query string, a header or a credential (ADR 0543 decision 4).
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decisions 4 and 8).
 */
import type { EgressDenialReason } from "#contracts/types/egress-denial-reason.type";

/**
 * One egress request as the audit keeps it.
 *
 * @example
 * const entry: EgressAuditEntry = {
 *   at: "2026-12-08T09:00:00.000Z", scopeId: "ten_42", taskId: "task_7", actor: "agent_build",
 *   host: "api.github.com", method: "GET", path: "/repos/acme/app", decision: "allowed",
 *   status: 200, bytesOut: 0, bytesIn: 2048, durationMs: 120, credential: true,
 * };
 */
export interface EgressAuditEntry {
  /** When the request was made, ISO 8601 in UTC. */
  readonly at: string;

  /** The scope the task runs for, whose audit trail this entry belongs to. */
  readonly scopeId: string;

  /** The task the request was sent for, by whose reference its policy was loaded. */
  readonly taskId: string;

  /** The sandbox it came from, when there was one. */
  readonly sandboxId?: string;

  /** The agent principal. */
  readonly actor: string;

  /** The human the agent acts for. */
  readonly onBehalfOf?: string;

  /** The host asked for, lower case. */
  readonly host: string;

  /** The method, upper case. */
  readonly method: string;

  /** The path, without the query string. */
  readonly path: string;

  /** Whether the gateway sent it. */
  readonly decision: "allowed" | "denied";

  /**
   * Why it was denied: `floor`, `not_allowed`, `scheme`, `url`, `too_large` (the response passed the size cap), or
   * `no_policy` (the reference named no task; then the tenant and actor are empty and `taskId` is the reference).
   */
  readonly reason?: EgressDenialReason;

  /** The upstream status, or 0 when nothing came back. */
  readonly status: number;

  /** The request body's size in bytes. */
  readonly bytesOut: number;

  /** The response body's size in bytes. */
  readonly bytesIn: number;

  /** How long it took, in whole milliseconds. */
  readonly durationMs: number;

  /** Whether the gateway added a credential. */
  readonly credential: boolean;
}
