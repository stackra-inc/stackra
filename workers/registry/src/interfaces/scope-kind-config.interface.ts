/**
 * Stackra file contract:
 * Purpose: `ScopeKindConfig`: what a namespace's display configuration says about one item kind: its tab label, its
 *          install command and its "use" link.
 * Boundary: type only; parsed and checked by `scopeBrandOf`.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 11); STA-3774.
 */
import type { LocalisedText } from "#src/interfaces/localised-text.interface";

/** One kind's settings in a namespace. */
export interface ScopeKindConfig {
  /** The tab label, or null for the default label of the kind (`BROWSE_KINDS`). */
  readonly label: LocalisedText | null;
  /**
   * The install command template, or null for the default of the kind (`pnpm add {name}`, or an MCP config snippet
   * for `mcp`). `{name}` is the full name, `{bare}` the name without the scope, `{short}` the bare name without its
   * `<kind>-` prefix or `-<kind>` suffix.
   */
  readonly install: string | null;
  /** A link that opens the item in a product (for example "Use in Tanel"), shown instead of the install command. */
  readonly use: { readonly url: string; readonly label: LocalisedText | null } | null;
}
