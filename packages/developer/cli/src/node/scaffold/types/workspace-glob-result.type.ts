/**
 * Stackra file contract:
 * Purpose: `WorkspaceGlobResult`, what `ensureWorkspaceGlob` returns: the `pnpm-workspace.yaml` text to write and the
 *          glob it added to `packages`, if any (STA-3470).
 * Boundary: type only.
 * Runtime: node
 * Governing contract: ADR 0126 (scaffold templates); ADR 0305 (rules 10 to 13: one declaration per file); STA-3470.
 */

/** The workspace text to write, and the glob added to it (undefined when the list already covered the member). */
export type WorkspaceGlobResult = {
  /** The workspace text, with the glob added when it was missing. */
  readonly text: string;

  /** The glob that was added, or undefined when the list already covered the member. */
  readonly added: string | undefined;
};
