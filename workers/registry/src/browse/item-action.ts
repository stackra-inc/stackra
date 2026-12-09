/**
 * Stackra file contract:
 * Purpose: `itemAction`: what an item's card offers, by kind: a "use" link when the namespace configures one for the
 *          kind (for example "Use in Tanel" for a template or a teammate), an MCP config snippet for an `mcp` server,
 *          else a copy-able install command (the kind's configured template, or `pnpm add <name>`). Every action is
 *          one fixed-height row (`installRow`, STA-3826), so it never changes the card's height: the MCP snippet shows
 *          on one line and copies pretty-printed.
 * Boundary: pure HTML; every value is escaped, and a "use" URL is an https URL checked by `scopeBrandOf` with the
 *           item's name URL-encoded into it.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 11: kinds, `stackra.mcp`); STA-3774.
 */
import { escapeHtml } from "#src/browse/escape-html";
import { installRow } from "#src/browse/install-row";
import { BROWSE_MESSAGES } from "#src/constants/browse-messages.constant";
import { SUFFIX_KINDS } from "#src/constants/suffix-kinds.constant";
import { splitName } from "#src/http/split-name";
import type { BrowseLocale } from "#src/interfaces/browse-locale.type";
import type { CatalogueItem } from "#src/interfaces/catalogue-item.interface";
import type { ScopeBrand } from "#src/interfaces/scope-brand.interface";

/** The bare name without its kind's `<kind>-` prefix or `-<kind>` suffix, as `stackra add <kind> <short>` takes it. */
const shortOf = (bare: string, kind: string): string => {
  if (kind === "package") return bare;
  if (SUFFIX_KINDS.includes(kind))
    return bare.endsWith(`-${kind}`) ? bare.slice(0, -kind.length - 1) : bare;
  return bare.startsWith(`${kind}-`) ? bare.slice(kind.length + 1) : bare;
};

/** A template with `{name}`, `{bare}` and `{short}` filled. */
const fill = (template: string, name: string, bare: string, short: string): string =>
  template.replaceAll("{name}", name).replaceAll("{bare}", bare).replaceAll("{short}", short);

/**
 * The action of one item's card.
 *
 * @example
 * itemAction(coreItem, stackra, "en"); // one row: "pnpm add @stackra/core" and its Copy icon button
 */
export function itemAction(item: CatalogueItem, brand: ScopeBrand, locale: BrowseLocale): string {
  const text = BROWSE_MESSAGES[locale];
  const installLabel = text.copyInstall.replace("{name}", item.name);
  const kind = item.kind as string;
  const config = brand.kinds[kind];
  const { bare } = splitName(item.name);
  const short = shortOf(bare, kind);
  if (config?.use) {
    const url = fill(
      config.use.url,
      encodeURIComponent(item.name),
      encodeURIComponent(bare),
      encodeURIComponent(short),
    );
    const label = config.use.label?.[locale] ?? BROWSE_MESSAGES[locale].use;
    return `<div class="action"><a class="use" href="${escapeHtml(url)}">${escapeHtml(label)}</a></div>`;
  }
  if (config?.install) {
    const command = fill(config.install, item.name, bare, short);
    return `<div class="action">${installRow({ shown: command, label: installLabel, locale })}</div>`;
  }
  if (kind === "mcp") {
    const server = { mcpServers: { [short]: { command: "npx", args: ["-y", item.name] } } };
    // One line in the card; the clipboard gets the readable, indented form an MCP client file uses.
    return `<div class="action">${installRow({
      shown: JSON.stringify(server),
      copied: JSON.stringify(server, null, 2),
      label: text.copySnippet.replace("{name}", item.name),
      locale,
    })}</div>`;
  }
  const command = `pnpm add ${item.name}`;
  return `<div class="action">${installRow({ shown: command, label: installLabel, locale })}</div>`;
}
