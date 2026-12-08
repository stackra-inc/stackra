/**
 * Stackra file contract:
 * Purpose: `ChangeContext`, who made a change to a scope's requirement progress, when, and under which catalogue
 *          version: what every audit entry records besides the change itself.
 * Boundary: type only; the actions build it from the call (`ctx.actor`, `ctx.now()`) and the resolved catalogue.
 * Runtime: node
 * Governing contract: STA-3735 ("with an audit trail").
 */

/**
 * One per call.
 *
 * @example
 * const change: ChangeContext = { actorId: ctx.actor.id, at: ctx.now(), catalogueVersion: catalogue.version };
 */
export type ChangeContext = {
  /** The public id of the person, agent or job. */
  readonly actorId: string;
  /** The call's instant. */
  readonly at: Date;
  /** The resolved catalogue's version. */
  readonly catalogueVersion: string;
};
