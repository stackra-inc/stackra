/**
 * Stackra file contract:
 * Purpose: `distTagRefusal`: why a dist-tag name may not be written, or null (STA-3976 F3). npm resolves an install
 *          spec as a dist-tag first, so a tag named like a semver range (`1.x`, `v2`, `^1`, `*`) would silently
 *          replace the range a consumer wrote with whatever version the tag points at. npm's own registry refuses
 *          such tags; this registry now does the same.
 * Boundary: pure, names only. Whether the tag's target version exists is the caller's check.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 6, as amended 2026-12-09).
 */

/** A tag is a letter, then letters, digits, `.`, `_` or `-`, at most 64 characters (`latest`, `next`, `canary-2`). */
const TAG = /^[a-z][a-z\d._-]{0,63}$/i;

/**
 * A name a semver range parser would read as a range: a leading digit (`1`, `1.x`), or an `x`/`X` wildcard on its own
 * or before a separator (`x`, `x.1`, `X-1`), with or without a leading `v`. Ranges that start with `^ ~ < > = *` are
 * already outside `TAG`.
 */
const RANGE_LIKE = /^v?(?:\d|[xX](?:$|[.-]))/;

/**
 * Why `tag` may not be a dist-tag, or null when it may.
 *
 * @param tag - the dist-tag name a publish or a dist-tag write names.
 * @example
 * distTagRefusal("next"); // null
 * distTagRefusal("1.x"); // "dist-tag 1.x looks like a semver range"
 */
export function distTagRefusal(tag: string): string | null {
  // The range check first, so `1.x` is named for what it is rather than for its first character.
  if (RANGE_LIKE.test(tag)) return `dist-tag ${tag} looks like a semver range`;
  if (!TAG.test(tag))
    return `dist-tag ${JSON.stringify(tag)} must start with a letter and use only letters, digits, ".", "_" or "-"`;
  return null;
}
