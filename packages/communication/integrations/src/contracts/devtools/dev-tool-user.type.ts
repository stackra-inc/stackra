/**
 * Stackra file contract:
 * Purpose: `DevToolUser`, a person or bot account on a dev tool (a GitHub login, a Linear user, a Jira account), as a
 *          commit author, an assignee or an event's actor.
 * Boundary: a type only. The id is the tool's own; linking it to a Stackra account is the consumer's data, never a
 *           field here. The email is present only when the tool shares it.
 * Runtime: isomorphic
 * Governing contract: STA-3551; ADR 0355 (decisions 1 and 6); ADR 0447 (connectors by capability).
 */

/** An account on a dev tool. */
export interface DevToolUser {
  /** The tool's id of the account. */
  readonly id: string;

  /** The handle (GitHub login, Jira account name); the id when the tool has none. */
  readonly login: string;

  /** The display name. */
  readonly name?: string;

  /** The email, when the tool shares it. */
  readonly email?: string;

  /** The avatar picture URL. */
  readonly avatarUrl?: string;

  /** Whether the account is a bot or an app. */
  readonly bot?: boolean;
}
