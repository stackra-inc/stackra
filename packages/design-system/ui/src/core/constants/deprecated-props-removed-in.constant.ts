/**
 * Stackra file contract:
 * Purpose: `DEPRECATED_PROPS_REMOVED_IN`, the release that removes the prop names STA-3297 kept as deprecated aliases
 *          (`isPending`, `isSubmitting`, `isBusy`, `isSaving` for `isLoading`; an item's `key` for `id`). The aliases
 *          ship in 0.34.0 (the minor these changesets release from 0.33.1, `fixed` with every @stackra package) and
 *          are removed two minor releases later, in 0.36.0, so 0.35.0 is the last release that still has them.
 * Boundary: a constant only; the warning and the README's deprecation table read it.
 * Runtime: isomorphic
 * Governing contract: STA-3297 (each rename has a deprecation path and a changeset); ADR 0303 decision 7.
 */

/** The release whose changeset deletes the deprecated aliases. */
export const DEPRECATED_PROPS_REMOVED_IN = "@stackra/ui 0.36.0";
