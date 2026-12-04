/**
 * Stackra file contract:
 * Purpose: `ResolvedRunway`, a runway document with Runway's layers applied (plan item A42): the merged value the
 *          loaders hand every reader, the hosting preset in force and where it came from, and every leaf with its
 *          source.
 * Boundary: type only; `resolveRootRunway` and `resolveMemberRunway` build it, `renderResolvedRunway` prints it.
 * Runtime: isomorphic
 * Governing contract: ADR 0296; plan A42 (layers 1 to 4, recommendation 3).
 */
import type { HostingPreset } from "#core/enums/hosting-preset.enum";
import type { RunwayValueSource } from "#core/enums/runway-value-source.enum";
import type { ResolvedEntry } from "#core/types/resolved-entry.type";

/** A runway with its defaults applied. */
export type ResolvedRunway = {
  /** The merged document: the file's own keys first, then the keys only a lower layer gave. */
  readonly value: unknown;
  /** The hosting preset the root selects (`hosting:`), or the default one. */
  readonly hosting: { readonly preset: HostingPreset; readonly source: RunwayValueSource };
  /** Every leaf of `value`, in document order, with its source. */
  readonly entries: readonly ResolvedEntry[];
};
