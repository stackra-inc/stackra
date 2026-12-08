/**
 * Stackra file contract:
 * Purpose: `versionSatisfies(version, range)`, whether a tool's version (`24.11.0`, `v24.11.0`) meets a package.json
 *          `engines` range, so `stackra dev` can tell whether the node and pnpm on PATH are new enough without mise
 *          (STA-3777). It reads the range forms an `engines` field uses: `>=`, `>`, `<`, `<=`, `=`, a bare or partial
 *          version (`24`, `24.x`, `24.1`), `^`, `~`, `*`, several comparators joined by spaces (all must hold) and
 *          alternatives joined by `||` (one must hold). Prerelease and build tags are ignored on both sides.
 * Boundary: pure. A range it cannot read (a hyphen range, a partial version after `>` or `<=`, text that is not a
 *           version) answers `undefined`, never a guess, so the caller can keep its stricter path.
 * Runtime: node
 * Governing contract: STA-3777 (mise is optional when node and pnpm already meet the app's versions); ADR 0027.
 */

/** A version as three numbers: major, minor, patch. */
type Triple = readonly [number, number, number];

/** One `engines` comparator: an optional operator, then a version whose parts may be `x`, `X` or `*`. */
const COMPARATOR =
  /^(>=|<=|>|<|=|\^|~)?v?(\d+|[xX*])(?:\.(\d+|[xX*]))?(?:\.(\d+|[xX*]))?(?:[-+].*)?$/;

/** A tool's version, read leniently: a leading `v` and any prerelease or build tag are dropped. */
const VERSION = /^v?(\d+)(?:\.(\d+))?(?:\.(\d+))?/;

/** Negative when `a` is older than `b`, zero when equal, positive when newer. */
function compare(a: Triple, b: Triple): number {
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}

/**
 * Whether `found` meets one comparator, or `undefined` when the comparator cannot be read.
 *
 * Each form is turned into a lower bound (inclusive) and an upper bound (exclusive) first, the way npm reads them:
 * `24` and `24.x` are `>=24.0.0 <25.0.0`, `^24.1.0` is `>=24.1.0 <25.0.0`, `~24.1.0` is `>=24.1.0 <24.2.0`.
 */
function meets(found: Triple, comparator: string): boolean | undefined {
  if (comparator === "*" || comparator === "x" || comparator === "X") return true;
  const match = COMPARATOR.exec(comparator);
  if (match === null) return undefined;
  const operator = match[1] ?? "";
  // The parts given, up to the first wildcard: `24.x.5` reads as `24`, as npm does.
  const parts: number[] = [];
  for (const part of [match[2], match[3], match[4]]) {
    if (part === undefined || !/^\d+$/.test(part)) break;
    parts.push(Number(part));
  }
  // A wildcard alone (`>=x`, `^*`) allows every version; nothing is below or above every version.
  if (parts.length === 0) return operator !== "<" && operator !== ">";
  const exact = parts.length === 3;
  const base: Triple = [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
  // The first version past the partial one (`24` → `25.0.0`, `24.1` → `24.2.0`).
  const next: Triple = parts.length === 1 ? [base[0] + 1, 0, 0] : [base[0], base[1] + 1, 0];
  switch (operator) {
    case ">=": {
      return compare(found, base) >= 0;
    }
    case "<": {
      return compare(found, base) < 0;
    }
    case ">": {
      // `>24` means past every 24.x; only a full version is read here, the rest is left to the caller.
      return exact ? compare(found, base) > 0 : undefined;
    }
    case "<=": {
      return exact ? compare(found, base) <= 0 : undefined;
    }
    case "^": {
      // The upper bound is the next change of the first non-zero part (`^0.3.1` stops before 0.4.0).
      const upper: Triple =
        base[0] > 0 || parts.length === 1
          ? [base[0] + 1, 0, 0]
          : base[1] > 0 || parts.length === 2
            ? [0, base[1] + 1, 0]
            : [0, 0, base[2] + 1];
      return compare(found, base) >= 0 && compare(found, upper) < 0;
    }
    case "~": {
      const upper: Triple = parts.length === 1 ? [base[0] + 1, 0, 0] : [base[0], base[1] + 1, 0];
      return compare(found, base) >= 0 && compare(found, upper) < 0;
    }
    default: {
      // A bare or `=` version: exact when full, a whole minor or major line when partial.
      return exact
        ? compare(found, base) === 0
        : compare(found, base) >= 0 && compare(found, next) < 0;
    }
  }
}

/**
 * Whether `version` meets `range`.
 *
 * @param version - the version a tool printed, such as `v24.11.0` (`node --version`) or `12.16.1` (`pnpm --version`).
 * @param range - an `engines` range, such as `>=24.0.0` or `^12 || ^13`.
 * @returns `true` or `false`, or `undefined` when either side cannot be read.
 * @example
 * versionSatisfies("v24.11.0", ">=24.0.0"); // true
 * versionSatisfies("22.3.0", ">=24.0.0"); // false
 * versionSatisfies("24.0.0", "24.0.0 - 25.0.0"); // undefined (hyphen ranges are not read)
 */
export function versionSatisfies(version: string, range: string): boolean | undefined {
  const match = VERSION.exec(version.trim());
  if (match === null) return undefined;
  const found: Triple = [Number(match[1]), Number(match[2] ?? 0), Number(match[3] ?? 0)];
  const alternatives = range.trim() === "" ? ["*"] : range.split("||");
  let unreadable = false;
  for (const alternative of alternatives) {
    // `>= 24` is written with a space by some; join an operator to the version that follows it.
    const comparators = alternative
      .trim()
      .replaceAll(/(>=|<=|>|<|=|\^|~)\s+/g, "$1")
      .split(/\s+/)
      .filter((comparator) => comparator !== "");
    const answers = (comparators.length === 0 ? ["*"] : comparators).map((comparator) =>
      meets(found, comparator),
    );
    if (answers.includes(undefined)) {
      unreadable = true;
      continue;
    }
    if (answers.every((answer) => answer === true)) return true;
  }
  // No alternative held: say so only when every one was read; otherwise the answer is not known.
  return unreadable ? undefined : false;
}
