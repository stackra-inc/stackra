/**
 * Stackra file contract:
 * Purpose: `RequirementActions`, the callbacks a host passes to the Requirements Center parts, one per action route of
 *          `@stackra/requirements` (`POST /app/requirements/:requirementId/<action>`). Each returns a promise: the parts
 *          show the action pending until it settles, and a failure in the catalogue's words when it rejects.
 * Boundary: types only; the host wires each to HTTP and refreshes the checklists after. An action left out is not
 *           offered, so a read-only view passes none. The rejection's own message is never shown: server text is not
 *           written for the member.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12); ADR 0302 (decision 3); STA-3735.
 */

/** The actions on a requirement, each by its id. */
export interface RequirementActions {
  /** Starts a requirement that is not started. */
  readonly onStart?: ((id: string) => Promise<unknown>) | undefined;
  /** Records the member's attested answer. */
  readonly onAttest?: ((id: string, answer: string) => Promise<unknown>) | undefined;
  /** Marks the requirement as waiting on the store, with an optional note. */
  readonly onMarkWaiting?: ((id: string, note?: string) => Promise<unknown>) | undefined;
  /** Marks the requirement done. */
  readonly onComplete?: ((id: string) => Promise<unknown>) | undefined;
  /** Runs the requirement's automatic check. */
  readonly onRunCheck?: ((id: string) => Promise<unknown>) | undefined;
  /**
   * Sends a message to support about the requirement. It resolves with the support conversation's id (a string)
   * when the host has it, so the button can say the conversation is open; any other value is ignored.
   */
  readonly onContactSupport?: ((id: string, message: string) => Promise<unknown>) | undefined;
}
