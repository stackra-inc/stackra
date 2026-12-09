/**
 * Stackra file contract:
 * Purpose: `monogramOf`: the one or two letters on a generated cover (STA-3826): the first letters of the first two
 *          words of a name without its scope (`@stackra/loyalty-kit` gives "LK", `@stackra/core` gives "C"), or of the
 *          scope itself for a namespace (`@tanel` gives "T").
 * Boundary: pure. npm names are lower-case ASCII, so the result is at most two upper-case ASCII letters or digits;
 *           callers still escape it.
 * Runtime: worker
 * Governing contract: ADR 0453; STA-3826.
 */

/**
 * The monogram of an item's name or a namespace's scope.
 *
 * @example
 * monogramOf("@stackra/loyalty-kit"); // "LK"
 * monogramOf("@stackra/core"); // "C"
 * monogramOf("@tanel"); // "T"
 */
export function monogramOf(name: string): string {
  // `@scope/bare` keeps the bare name; a bare `@scope` keeps the scope without its `@`.
  const slash = name.indexOf("/");
  const bare = slash === -1 ? name.replace(/^@/, "") : name.slice(slash + 1);
  const words = bare.split(/[-_.~]+/).filter((word) => word !== "");
  const letters = words
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("");
  return letters === "" ? "?" : letters.toUpperCase();
}
