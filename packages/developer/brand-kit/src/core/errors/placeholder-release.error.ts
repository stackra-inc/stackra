/**
 * Stackra file contract:
 * Purpose: `PlaceholderReleaseError`, thrown by `assertNoPlaceholdersForRelease` when a production release or a store
 *          submission would ship a Stackra placeholder or miss a required slot; `findings` names each one.
 * Boundary: an error class; the message lists every finding.
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended: the app asset kit, decision D6).
 */
import type { BrandCheckIssue } from "#contracts/types/brand-check-issue.type";

/** A release refused over brand slots; `findings` names each one. */
// shortcut: extends Error as InvalidBrandKitError does, until @stackra/errors ships Refusal (ADR 0232).
export class PlaceholderReleaseError extends Error {
  /** The machine code (ADR 0140). */
  readonly code = "placeholder_release_refused";

  /** The error category: the release's input breaks the release rule. */
  readonly category = "validation";

  /** One finding per refused slot or source problem. */
  readonly findings: readonly BrandCheckIssue[];

  constructor(what: string, findings: readonly BrandCheckIssue[]) {
    super(
      `${what} refuses the brand slots: ${findings.map((finding) => finding.message).join("; ")}`,
    );
    this.name = "PlaceholderReleaseError";
    this.findings = findings;
  }
}
