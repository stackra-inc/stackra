/**
 * Stackra file contract:
 * Purpose: `ScopeBrand`: one public namespace as the browser shows it: its scope row's access and licence rule, its
 *          parsed display configuration (title, description, logo, colours, links, owner team, hosts, order, kinds)
 *          and its item counts per kind.
 * Boundary: type only; built by `scopeBrandsOf` from D1 rows, every value already checked (URLs are https, colours
 *           are #hex or oklch(), the logo SVG is inline and script-free).
 * Runtime: worker
 * Governing contract: ADR 0453 (decisions 10 to 12); ADR 0527 (namespaces as data); STA-3774.
 */
import type { LocalisedText } from "#src/interfaces/localised-text.interface";
import type { ScopeKindConfig } from "#src/interfaces/scope-kind-config.interface";

/** One public namespace of the registry, ready to render. */
export interface ScopeBrand {
  /** The scope, such as `@stackra`. */
  readonly scope: string;
  /** Who may read it: anyone, or licence holders. Internal scopes never become a `ScopeBrand`. */
  readonly access: "open" | "licensed";
  /**
   * The scope row's licence rule: `open-source`, or `commercial` for a scope that is not open source (Stackra Pro,
   * or a proprietary, all-rights-reserved scope such as `@tanel`, migration 0020). An `open` scope with the
   * `commercial` rule is labelled "Proprietary", never "Open".
   */
  readonly licence: "open-source" | "commercial";
  /** The namespace's name; the scope when the configuration has none. */
  readonly title: LocalisedText;
  /** One line about the namespace, or null. */
  readonly description: LocalisedText | null;
  /** The logo as inline SVG markup (from an asset key or the configuration), or null for the text fallback. */
  readonly logoSvg: string | null;
  /** The text shown when there is no usable SVG: the configured `logo.text`, else the title. */
  readonly logoText: LocalisedText;
  /** The accent colour (cards, tabs), or null for the theme's. */
  readonly accent: string | null;
  /** The ink (text) colour of the namespace's header panel, or null for the theme's. */
  readonly ink: string | null;
  /** The paper (ground) colour of the namespace's header panel, or null for the theme's. */
  readonly paper: string | null;
  /** The documentation link, or null. */
  readonly docsUrl: string | null;
  /** The source repository link, or null. */
  readonly githubUrl: string | null;
  /** A product gallery link (for example Tanel's member apps), or null. */
  readonly galleryUrl: string | null;
  /** The owner team's name, or null. */
  readonly owner: string | null;
  /** Hosts whose `/` opens this namespace's page, lower case. */
  readonly hosts: readonly string[];
  /** The namespace's place on the home page, lower first. */
  readonly order: number;
  /** The kinds the configuration names, with their settings, in configuration order. */
  readonly kinds: Readonly<Record<string, ScopeKindConfig>>;
  /** How many listed items the namespace holds, per kind (no `name_rules` name is counted). */
  readonly counts: Readonly<Record<string, number>>;
  /** The sum of `counts`. */
  readonly items: number;
}
