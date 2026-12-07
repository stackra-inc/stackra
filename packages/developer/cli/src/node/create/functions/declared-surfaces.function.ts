/**
 * Stackra file contract:
 * Purpose: `declaredSurfaces(files)`, which of the `CREATE_SURFACES` the starter profile's root `runway.yaml` already
 *          turns on (`surfaces.console`, `surfaces.admin`, `mobile.app`): the default of `stackra create`'s surface
 *          question, and what a run with no terminal and no `--surfaces` keeps.
 * Boundary: pure; reads the in-memory files only. A starter without a root runway, or one that does not parse,
 *           declares none (the runway step reports a broken file later, with its own message).
 * Runtime: node
 * Governing contract: STA-3662 (with no terminal and no flag the profile's default is used, and said); ADR 0515.
 */
import { parse } from "yaml";

import { CREATE_SURFACES } from "#node/create/constants/create-surfaces.constant";

/** Whether `value` is a plain YAML map. */
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * The names of the surfaces the root runway already declares, in `CREATE_SURFACES` order.
 *
 * @param files - the app's files after `starterFiles`.
 * @returns the declared names; empty when there is no root runway.
 * @example
 * declaredSurfaces(starterFiles(starter, { profile: "minimal", … })); // ["console"]
 */
export function declaredSurfaces(files: ReadonlyMap<string, Uint8Array>): string[] {
  const bytes = files.get("runway.yaml");
  if (bytes === undefined) return [];
  let runway: unknown;
  try {
    runway = parse(new TextDecoder().decode(bytes));
  } catch {
    return [];
  }
  if (!isRecord(runway)) return [];
  return CREATE_SURFACES.filter((surface) => {
    const block = runway[surface.block];
    return isRecord(block) && block[surface.key] !== undefined && block[surface.key] !== null;
  }).map((surface) => surface.name);
}
