/**
 * Stackra file contract:
 * Purpose: `IdentityApplyOutcome`, what `applyIdentity` answers (STA-3856): whether it applied, the public ids it found
 *          or made (organisation, project, each app's client id, the admin user, the events target, the claims target),
 *          and every `<vault path>/<name>` it wrote, in order.
 * Boundary: a type only; ids and names, never a value. `stackra runway up` (G7) reads it to go on with the next step.
 * Runtime: node
 * Governing contract: ADR 0173; STA-3856; STA-4010.
 */

/** The outcome of one identity run. */
export type IdentityApplyOutcome = {
  /** False for a dry run, which calls nothing. */
  readonly applied: boolean;
  /** The organisation id. */
  readonly organizationId?: string;
  /** The project id: the bearer audience, public config. */
  readonly projectId?: string;
  /** Each app's client id, by member key. */
  readonly clientIds: Readonly<Record<string, string>>;
  /** The admin machine user's id. */
  readonly adminUserId?: string;
  /** The events target's id. */
  readonly targetId?: string;
  /** The claims target's id (STA-4010). */
  readonly claimsTargetId?: string;
  /** `<vault path>/<name>` of every write, in order. */
  readonly written: readonly string[];
};
