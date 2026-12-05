/**
 * Stackra file contract:
 * Purpose: `ApiProp`, one row of a generated API table.
 * Boundary: a type only, in its own file.
 * Runtime: isomorphic
 * Governing contract: showcase redesign spec (2026-10-27) section 7.1; ADR 0305 (one declaration per file); STA-3297
 *                     (`defaultNote`).
 */

/** One prop, render prop, event or animation option of a part. */
export interface ApiProp {
  /** The member's name. */
  readonly name: string;
  /** The member's type as written. */
  readonly type: string;
  /** The default value, when there is one and it is a literal (`3`, `true`, `md`). */
  readonly default?: string;
  /** The default in words, when the description states one that is no literal ("today"; STA-3297, review M6). */
  readonly defaultNote?: string;
  /** True when the member must be passed. */
  readonly required: boolean;
  /** English; Arabic comes from `api::<key>.<Part>.<prop>`. */
  readonly description: string;
  /** Where the member is declared. */
  readonly source: "stackra" | "heroui" | "react-aria";
  /** The HeroUI prop this one replaces ("isPending" on our "isLoading"). */
  readonly replaces?: string;
  /** The deprecation note, when the member is deprecated. */
  readonly deprecated?: string;
}
