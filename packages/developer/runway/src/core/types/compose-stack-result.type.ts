/**
 * Stackra file contract:
 * Purpose: `ComposeStackResult`, what `deployCompose` and `rollbackCompose` answer (STA-3856 gap G1): the stack and
 *          environment, the revision now running, the one before it, whether anything changed, and whether the run
 *          applied or only printed names, and the vault names of its outputs (the values it copied into the vault, such as
 *          ZITADEL's first-instance token for the identity stage, G2) with the ones this run wrote.
 * Boundary: type only; names and revisions, never a value. `runway up` (G7) prints it and resumes from it.
 * Runtime: isomorphic
 * Governing contract: STA-3856.
 */

/** One stack deploy's outcome. */
export type ComposeStackResult = {
  /** The stack's key. */
  readonly stack: string;
  /** The runway environment. */
  readonly environment: string;
  /** The revision the run planned (deploy) or went back to (rollback). */
  readonly revision: string;
  /** The revision that ran before, or `null` on a first apply. */
  readonly previous: string | null;
  /** True when the running revision changed; false on an idempotent re-apply and on a names-only run. */
  readonly changed: boolean;
  /** True when the host was touched; false on a names-only run (`--names`). */
  readonly applied: boolean;
  /**
   * The vault names of the stack's outputs (`STACKRA_ZITADEL_BOOTSTRAP_TOKEN`), which the next stage of `runway up`
   * reads from the stack's vault folder. Names only.
   */
  readonly outputs: readonly string[];
  /** The output names this run wrote into the vault; an output the vault already held is kept, not written again. */
  readonly written: readonly string[];
};
