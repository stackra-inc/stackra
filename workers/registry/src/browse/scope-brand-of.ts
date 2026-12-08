/**
 * Stackra file contract:
 * Purpose: `scopeBrandOf`: one public scope row and its item counts as a `ScopeBrand`: the scope's `display` JSON
 *          (migration 0019) parsed and checked, with a fallback for every missing or unusable value.
 * Boundary: pure and total: it never throws, whatever the row holds, so a bad configuration entry shows the scope's
 *           name instead of breaking a page (and never touches an install, which never reads `display`). Only checked
 *           values pass: https links, #hex or oklch() colours, host names, and logo SVG that is inline markup with no
 *           script, no event handler, no foreign object, no style block and no reference outside itself, so the page
 *           keeps its CSP and makes no external request. Internal scopes are refused by the caller, never here.
 * Runtime: worker
 * Governing contract: ADR 0453 (decisions 10 to 12); ADR 0527 (namespaces as data); STA-3774.
 */
import { SCOPE_LOGO_ASSETS } from "#src/constants/scope-logo-assets.constant";
import type { LocalisedText } from "#src/interfaces/localised-text.interface";
import type { ScopeBrand } from "#src/interfaces/scope-brand.interface";
import type { ScopeKindConfig } from "#src/interfaces/scope-kind-config.interface";
import type { ScopeRow } from "#src/interfaces/scope-row.interface";

/** A loosely typed JSON object. */
type Json = Readonly<Record<string, unknown>>;

/** The largest inline logo accepted, in characters (an SVG mark is a few kilobytes). */
const MAX_SVG = 65_536;

/** A colour value: #rgb, #rrggbb, #rrggbbaa, or oklch(L C H) with optional percentages and alpha. */
const COLOUR =
  /^(#[0-9a-f]{3}|#[0-9a-f]{6}|#[0-9a-f]{8}|oklch\(\s*[0-9.]+%?\s+[0-9.]+%?\s+[0-9.]+(\s*\/\s*[0-9.]+%?)?\s*\))$/i;

/** A lower-case DNS host name, as REGISTRY_ALIAS_HOSTS holds them. */
const HOSTNAME = /^(?=.{1,253}$)[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;

/**
 * What an inline logo may not contain: script, event handlers, foreign HTML, style blocks (which could reach outside
 * the logo), `url(` other than a local fragment, and any href or src that is not a local fragment.
 */
const UNSAFE_SVG =
  /<\s*(script|foreignobject|style|iframe|object|embed|image)|\son[a-z]+\s*=|javascript:|url\(\s*(?!["']?#)|(href|src)\s*=\s*(?!["']?#)/i;

/** An object, or null. */
const objectOf = (value: unknown): Json | null =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Json) : null;

/** A trimmed non-empty string, or null. */
const textOf = (value: unknown, max = 300): string | null =>
  typeof value === "string" && value.trim() !== "" ? value.trim().slice(0, max) : null;

/** A string or `{ en, ar }` as text in both locales (a missing Arabic text falls back to the English), or null. */
const localisedOf = (value: unknown, max = 300): LocalisedText | null => {
  const plain = textOf(value, max);
  if (plain !== null) return { en: plain, ar: plain };
  const object = objectOf(value);
  const en = textOf(object?.en, max);
  if (en === null) return null;
  return { en, ar: textOf(object?.ar, max) ?? en };
};

/** An https URL as text, or null. */
const httpsOf = (value: unknown): string | null => {
  const text = textOf(value, 2048);
  if (text === null) return null;
  try {
    return new URL(text).protocol === "https:" ? text : null;
  } catch {
    return null;
  }
};

/** A checked colour, or null. */
const colourOf = (value: unknown): string | null => {
  const text = textOf(value, 64);
  return text !== null && COLOUR.test(text) ? text : null;
};

/** A checked inline SVG logo, or null. */
const svgOf = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const svg = value.trim();
  if (svg.length > MAX_SVG || !/^<svg[\s>]/i.test(svg) || !/<\/svg>$/i.test(svg)) return null;
  // Only one root element: nothing may follow the closing tag of the first <svg>.
  if (svg.toLowerCase().indexOf("</svg>") !== svg.length - "</svg>".length) return null;
  return UNSAFE_SVG.test(svg) ? null : svg;
};

/** The logo of a display configuration: an asset key, else an inline SVG, else null. */
const logoOf = (logo: Json | null): string | null => {
  const asset = textOf(logo?.asset, 100);
  if (asset !== null && Object.hasOwn(SCOPE_LOGO_ASSETS, asset))
    return SCOPE_LOGO_ASSETS[asset] ?? null;
  return svgOf(logo?.svg);
};

/** One kind's settings. */
const kindOf = (value: unknown): ScopeKindConfig => {
  const object = objectOf(value);
  const use = objectOf(object?.use);
  const url = httpsOf(use?.url);
  return {
    label: localisedOf(object?.label, 60),
    install: textOf(object?.install, 500),
    use: url === null ? null : { url, label: localisedOf(use?.label, 60) },
  };
};

/** The kinds a configuration names (a kind is lower-case letters, digits and dashes). */
const kindsOf = (value: unknown): Record<string, ScopeKindConfig> => {
  const kinds: Record<string, ScopeKindConfig> = {};
  for (const [kind, config] of Object.entries(objectOf(value) ?? {}))
    if (/^[a-z][a-z0-9-]{0,31}$/.test(kind)) kinds[kind] = kindOf(config);
  return kinds;
};

/** The display JSON of a row as an object; an empty one when it is missing or not a JSON object. */
const displayOf = (row: ScopeRow): Json => {
  if (typeof row.display !== "string" || row.display === "") return {};
  try {
    return objectOf(JSON.parse(row.display)) ?? {};
  } catch {
    return {};
  }
};

/**
 * A public scope as a namespace of the browser.
 *
 * @example
 * scopeBrandOf({ scope: "@tanel", read_rule: "open", licence_rule: "commercial", commercial_licence: "x",
 *   display: '{"title":"Tanel","colors":{"accent":"#FF5F1F"}}' }, {}).accent; // "#FF5F1F"
 */
export function scopeBrandOf(
  row: ScopeRow & { readonly read_rule: "open" | "licensed" },
  counts: Readonly<Record<string, number>>,
): ScopeBrand {
  const display = displayOf(row);
  const logo = objectOf(display.logo);
  const colours = objectOf(display.colors);
  const links = objectOf(display.links);
  const title = localisedOf(display.title, 80) ?? { en: row.scope, ar: row.scope };
  const hosts = Array.isArray(display.hosts)
    ? display.hosts
        .filter((host): host is string => typeof host === "string")
        .map((host) => host.toLowerCase())
        .filter((host) => HOSTNAME.test(host))
    : [];
  const order =
    typeof display.order === "number" && Number.isFinite(display.order) ? display.order : 1000;
  return {
    scope: row.scope,
    access: row.read_rule,
    licence: row.licence_rule,
    title,
    description: localisedOf(display.description),
    logoSvg: logoOf(logo),
    logoText: localisedOf(logo?.text, 40) ?? title,
    accent: colourOf(colours?.accent),
    ink: colourOf(colours?.ink),
    paper: colourOf(colours?.paper),
    docsUrl: httpsOf(links?.docs),
    githubUrl: httpsOf(links?.github),
    galleryUrl: httpsOf(links?.gallery),
    owner: textOf(display.owner, 80),
    hosts,
    order,
    kinds: kindsOf(display.kinds),
    counts,
    items: Object.values(counts).reduce((sum, count) => sum + count, 0),
  };
}
