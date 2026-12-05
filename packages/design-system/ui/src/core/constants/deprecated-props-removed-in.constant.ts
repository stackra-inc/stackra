/**
 * Stackra file contract:
 * Purpose: `DEPRECATED_PROPS_REMOVED_IN`, the release that removes the prop names STA-3297 kept as deprecated aliases
 *          (`isPending`, `isSubmitting`, `isBusy`, `isSaving` for `isLoading`; an item's `key` for `id`; a scheduling
 *          block's `title` for `label`). The aliases ship with 0.35.0 and live for one minor release.
 * Boundary: a constant only; the warning and the README's deprecation table read it.
 * Runtime: isomorphic
 * Governing contract: STA-3297 (each rename has a deprecation path and a changeset); ADR 0303 decision 7.
 */

/** The release whose changeset deletes the deprecated aliases. */
export const DEPRECATED_PROPS_REMOVED_IN = "@stackra/ui 0.36.0";
