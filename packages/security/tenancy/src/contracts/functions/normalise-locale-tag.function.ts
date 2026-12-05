/**
 * Stackra file contract:
 * Purpose: `normaliseLocaleTag(tag)`, a stored or typed language tag in BCP 47 form: the POSIX `_` separator becomes
 *          `-` and a tag the runtime accepts takes its canonical case (`ar_SA` and `ar-sa` become `ar-SA`), so a tenant
 *          stored with an older form saves without its locale being fixed first (STA-3298, review L8).
 * Boundary: pure; uses the runtime's own `Intl`. A tag `Intl` still refuses after the separator fix comes back trimmed
 *           with `-` separators, for the schema to refuse.
 * Runtime: isomorphic
 * Governing contract: STA-3298; BCP 47 (RFC 5646).
 */

/**
 * The tag in BCP 47 form.
 *
 * @param tag - the tag as stored or typed.
 * @returns the canonical tag, or the trimmed tag with `-` separators when `Intl` refuses it.
 * @example
 * normaliseLocaleTag("ar_SA"); // "ar-SA"
 */
export function normaliseLocaleTag(tag: string): string {
  const dashed = tag.trim().replaceAll("_", "-");
  try {
    return Intl.getCanonicalLocales(dashed)[0] ?? dashed;
  } catch {
    // `Intl` throws a RangeError for a malformed tag; the schema refuses it.
    return dashed;
  }
}
