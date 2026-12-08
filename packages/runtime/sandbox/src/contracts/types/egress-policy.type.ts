/**
 * Stackra file contract:
 * Purpose: `EgressPolicy`, what the egress gateway applies to one task's outbound calls: who acts (tenant, task,
 *          sandbox, the agent principal and the human it acts for), the hosts it may reach, and the credentials added
 *          for some of them.
 * Boundary: a type only, plain data. The allow-list is data per tenant, project and task, edited in the console (ADR
 *           0543 decision 4), and `EgressPolicySource` loads it; it sits on top of the platform floor, which no
 *           policy can open. A host entry is an exact name (`api.github.com`) or a subdomain wildcard
 *           (`*.npmjs.org`, which does not match `npmjs.org` itself). Deny by default: an empty list allows nothing.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decision 4); ADR 0100 (decision 4).
 */
import type { EgressCredential } from "#contracts/types/egress-credential.type";

/**
 * One task's egress policy.
 *
 * @example
 * const policy: EgressPolicy = {
 *   scopeId: "ten_42", taskId: "task_7", sandboxId: "sbx_1f2e", actor: "agent_build", onBehalfOf: "usr_9",
 *   allow: ["registry.npmjs.org", "api.github.com"],
 *   credentials: [{ host: "api.github.com", connection: "conn_github_42" }],
 * };
 */
export interface EgressPolicy {
  /** The tenant the calls are made for. */
  readonly scopeId: string;

  /** The task the calls belong to. */
  readonly taskId: string;

  /** The sandbox the calls come from, when they come from one (the code step has none). */
  readonly sandboxId?: string;

  /** The agent principal that acts. */
  readonly actor: string;

  /** The human the agent acts for, when there is one. */
  readonly onBehalfOf?: string;

  /** The hosts the task may reach: exact names or `*.` subdomain wildcards. */
  readonly allow: readonly string[];

  /** The credentials added on the way out, by exact host. */
  readonly credentials: readonly EgressCredential[];
}
