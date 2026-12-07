/**
 * Stackra file contract:
 * Purpose: `parseSurfaces(value)`, the surface names of `stackra create --surfaces`: a comma list of the names in
 *          `CREATE_SURFACES` (`console,admin,mobile`), or `none` for an app with no surface, returned in the table's
 *          order without repeats.
 * Boundary: pure. Refuses an empty list, an unknown name and `none` beside another name, each as a usage error (exit 2)
 *           that lists the names, before the starter is fetched.
 * Runtime: node
 * Governing contract: STA-3662 (`--surfaces` refuses an unknown surface with a clear message); ADR 0515.
 */
import { UsageError } from "@stackra/console";

import { CREATE_SURFACES } from "#node/create/constants/create-surfaces.constant";

/** The word that asks for no surface at all. */
const NONE = "none";

/**
 * The surface names `value` asks for, in `CREATE_SURFACES` order.
 *
 * @param value - the `--surfaces` value: `console,admin,mobile`, `console`, or `none`.
 * @returns the names, deduplicated and ordered; empty for `none`.
 * @throws UsageError on an empty list, an unknown name, or `none` with other names.
 * @example
 * parseSurfaces("mobile, console"); // ["console", "mobile"]
 * parseSurfaces("none"); // []
 */
export function parseSurfaces(value: string): string[] {
  const known = CREATE_SURFACES.map((surface) => surface.name);
  const hint = `Name any of ${known.join(", ")} separated by commas, or ${NONE}`;
  const words = value
    .split(",")
    .map((word) => word.trim().toLowerCase())
    .filter((word) => word !== "");
  if (words.length === 0) throw new UsageError("--surfaces names no surface", hint);
  if (words.includes(NONE)) {
    if (words.some((word) => word !== NONE))
      throw new UsageError(`--surfaces ${value}: ${NONE} cannot be combined with a surface`, hint);
    return [];
  }
  const unknown = words.filter((word) => !known.includes(word));
  if (unknown.length > 0)
    throw new UsageError(
      `--surfaces ${value}: ${unknown.join(", ")} ${unknown.length === 1 ? "is not a surface" : "are not surfaces"} stackra create knows`,
      hint,
    );
  return known.filter((name) => words.includes(name));
}
